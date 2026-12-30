/* The owner's own homes (dashboard "My homes" and "List your home"). The owner sees everything about
   their home, including the parcel number and the exact point. */
import type { Tx } from "@my-better-t-app/db";
import {
	agents,
	homeChanges,
	homePhotos,
	homeStats,
	homes,
	payments,
	reports,
} from "@my-better-t-app/db/schema";
import { and, asc, desc, eq, gte, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { photosOf } from "../homes/dto";
import { homeFields } from "../homes/input";
import { DELETABLE, EDITABLE, ownerCan } from "../homes/status";
import {
	checkPhotos,
	checkPoint,
	lockHome,
	prevOf,
	replacePhotos,
	rowOf,
	sameVersion,
	undoHome,
} from "../homes/write";
import { protectedProcedure } from "../index";
import { cannot, notFound } from "../lib/errors";
import { blur } from "../lib/geo";
import { limit } from "../lib/limit";
import { log } from "../lib/log";
import { getSettings } from "../lib/settings";
import { teamOf } from "./agency";
import { approvedAgent } from "./agents";

const id = z.string().min(8).max(64);
/** whose homes: the ones I listed as an owner, as an agent, or my agency's agents' (to look at only) */
const as = z.enum(["owner", "agent", "agency"]).default("owner");

/** an agent with 20 homes that went live and no open report on them or their homes */
const TRUSTED_HOMES = 20;
async function trustedAgent(tx: Tx, agentId: string) {
	const [r] = await tx
		.select({
			live: sql<number>`count(*) filter (where ${homes.liveAt} is not null)::int`,
		})
		.from(homes)
		.where(eq(homes.agentId, agentId));
	if ((r?.live ?? 0) < TRUSTED_HOMES) return false;
	const open = await tx
		.select({ id: reports.id })
		.from(reports)
		.leftJoin(homes, eq(homes.id, reports.homeId))
		.where(and(eq(reports.state, "open"), or(eq(reports.userId, agentId), eq(homes.agentId, agentId))))
		.limit(1);
	return open.length === 0;
}

export const myHomesRouter = {
	list: protectedProcedure
		.input(z.object({ as }).default({ as: "owner" }))
		.handler(async ({ context: { db, me }, input }) => {
		const team = input.as === "agency" ? await teamOf(db, me.id) : [];
		if (input.as === "agency" && !team.length) return [];
		const rows = (
			await db
				.select({ home: homes, agentName: agents.name })
				.from(homes)
				.leftJoin(agents, eq(agents.userId, homes.agentId))
				.where(
					input.as === "agent"
						? eq(homes.agentId, me.id)
						: input.as === "agency"
							? inArray(homes.agentId, team)
							: and(eq(homes.ownerId, me.id), or(isNull(homes.agentId), ne(homes.agentId, me.id))),
				)
				.orderBy(desc(homes.createdAt))
				.limit(200)
		).map((r) => ({ ...r.home, agentName: r.agentName ?? "" }));
		const ids = rows.map((r) => r.id);
		if (!ids.length) return [];
		const since = new Date(Date.now() - 30 * 864e5).toLocaleDateString(
			"en-CA",
			{ timeZone: "Africa/Kigali" },
		);
		const [photos, stats, changes, promos] = await Promise.all([
			photosOf(db, ids),
			db
				.select({
					homeId: homeStats.homeId,
					kind: homeStats.kind,
					n: sql<number>`sum(${homeStats.count})::int`,
				})
				.from(homeStats)
				.where(and(inArray(homeStats.homeId, ids), gte(homeStats.day, since)))
				.groupBy(homeStats.homeId, homeStats.kind),
			db
				.select({ homeId: homeChanges.homeId, createdAt: homeChanges.createdAt })
				.from(homeChanges)
				.where(and(inArray(homeChanges.homeId, ids), eq(homeChanges.state, "open"))),
			db
				.select({ homeId: payments.homeId, id: payments.id, ref: payments.number })
				.from(payments)
				.where(and(inArray(payments.homeId, ids), eq(payments.what, "promote"), eq(payments.status, "waiting"))),
		]);
		return rows.map((h) => {
			const s = (kind: string) =>
				stats.find((x) => x.homeId === h.id && x.kind === kind)?.n ?? 0;
			return {
				...h,
				photos: photos.get(h.id) ?? [],
				/** the last 30 days */
				stats: { views: s("view"), whatsapp: s("whatsapp"), calls: s("call"), number: s("number") },
				changeWaiting: changes.some((c) => c.homeId === h.id),
				/** a promotion asked for and not paid yet */
				promoteWaiting: promos.find((p) => p.homeId === h.id)?.id ?? null,
			};
		});
	}),

	/** views of all my homes for each of the last 14 days, oldest first (the dashboard chart) */
	views: protectedProcedure.handler(async ({ context: { db, me } }) => {
		const day = (i: number) =>
			new Date(Date.now() - i * 864e5).toLocaleDateString("en-CA", { timeZone: "Africa/Kigali" });
		const rows = await db
			.select({ day: homeStats.day, n: sql<number>`sum(${homeStats.count})::int` })
			.from(homeStats)
			.innerJoin(homes, eq(homes.id, homeStats.homeId))
			.where(and(eq(homes.ownerId, me.id), eq(homeStats.kind, "view"), gte(homeStats.day, day(13))))
			.groupBy(homeStats.day);
		return Array.from({ length: 14 }, (_, k) => {
			const d = day(13 - k);
			return { day: d, n: rows.find((x) => x.day === d)?.n ?? 0 };
		});
	}),

	/** one home to edit; if an edit is waiting for the check, the form shows that instead */
	get: protectedProcedure
		.input(z.object({ id }))
		.handler(async ({ context: { db, me }, input }) => {
			const h = await db.query.homes.findFirst({
				where: and(eq(homes.id, input.id), eq(homes.ownerId, me.id)),
			});
			if (!h) throw notFound();
			const [photos, change] = await Promise.all([
				db
					.select({ publicId: homePhotos.publicId, alt: homePhotos.alt })
					.from(homePhotos)
					.where(eq(homePhotos.homeId, h.id))
					.orderBy(asc(homePhotos.position)),
				db.query.homeChanges.findFirst({
					where: and(eq(homeChanges.homeId, h.id), eq(homeChanges.state, "open")),
				}),
			]);
			return { ...h, photos, change: change?.data ?? null };
		}),

	/**
	 * New home or edit. A new home has an id made by the browser, so sending twice makes one home.
	 * An edit names the version it started from. A live or paused home keeps showing as it is, and
	 * the edit waits for the check; anything else goes back to review.
	 */
	save: protectedProcedure
		.input(
			homeFields.and(
				z.object({ id, version: z.number().int().min(1).optional() }),
			),
		)
		.handler(async ({ context: { db, me }, input }) => {
			limit(`save:${me.id}`, 30, 60 * 60);
			checkPhotos(me.id, input.photos);
			checkPoint(input.lat, input.lng);
			return db.transaction(async (tx) => {
				const [found] = await tx
					.select()
					.from(homes)
					.where(eq(homes.id, input.id))
					.for("update");

				if (!found) {
					if (input.version !== undefined) throw notFound();
					const isAgent = !!(await approvedAgent(tx, me.id));
					// Admin settings "Skip checks for trusted agents": a new home goes live at once
					const trusted = isAgent && (await getSettings(tx)).auto && (await trustedAgent(tx, me.id));
					await tx.insert(homes).values({
						id: input.id,
						ownerId: me.id,
						// an approved agent's home shows them as its agent, with their profile and phone
						agentId: isAgent ? me.id : null,
						...rowOf(input),
						lat: input.lat,
						lng: input.lng,
						...blur(input.lat, input.lng),
						status: trusted ? "live" : "in_review",
						liveAt: trusted ? new Date() : null,
					});
					await replacePhotos(tx, input.id, input.photos);
					await log(tx, {
						actorId: me.id,
						action: "home.created",
						subjectId: input.id,
						text: trusted ? `${input.title} went live (trusted agent, no check)` : `${input.title} was sent for checking`,
					});
					return { id: input.id, version: 1, status: trusted ? ("live" as const) : ("in_review" as const), waiting: false };
				}

				// someone else's id: say nothing about it
				if (found.ownerId !== me.id) throw notFound();
				// the same new home sent twice
				if (input.version === undefined)
					return { id: found.id, version: found.version, status: found.status, waiting: false };
				sameVersion(found, input.version);
				if (!EDITABLE.includes(found.status))
					throw cannot("This home can no longer be changed.");

				const moved = found.lat !== input.lat || found.lng !== input.lng;
				const version = found.version + 1;

				if (found.status === "live" || found.status === "paused") {
					// the edit waits; the public point is moved now, so it is ready when applied
					const data = {
						...rowOf(input),
						lat: input.lat,
						lng: input.lng,
						...(moved ? blur(input.lat, input.lng) : {}),
						photos: input.photos,
					};
					await tx
						.insert(homeChanges)
						.values({ homeId: found.id, data })
						.onConflictDoUpdate({
							target: homeChanges.homeId,
							targetWhere: sql`${homeChanges.state} = 'open'`,
							set: { data, createdAt: new Date() },
						});
					await tx.update(homes).set({ version }).where(eq(homes.id, found.id));
					await log(tx, {
						actorId: me.id,
						action: "home.change_sent",
						subjectId: found.id,
						text: `Changes to ${found.title} were sent for checking`,
					});
					return { id: found.id, version, status: found.status, waiting: true };
				}

				await tx
					.update(homes)
					.set({
						...rowOf(input),
						lat: input.lat,
						lng: input.lng,
						...(moved ? blur(input.lat, input.lng) : {}),
						status: "in_review",
						reason: null,
						version,
					})
					.where(eq(homes.id, found.id));
				await replacePhotos(tx, found.id, input.photos);
				await log(tx, {
					actorId: me.id,
					action: "home.edited",
					subjectId: found.id,
					text: `${input.title} was sent for checking again`,
				});
				return { id: found.id, version, status: "in_review" as const, waiting: false };
			});
		}),

	/** Pause, Show again, Mark as sold or rented */
	setStatus: protectedProcedure
		.input(
			z.object({
				id,
				version: z.number().int(),
				to: z.enum(["live", "paused", "sold", "rented"]),
			}),
		)
		.handler(({ context: { db, me }, input }) =>
			db.transaction(async (tx) => {
				const h = await lockHome(tx, input.id);
				if (h.ownerId !== me.id) throw notFound();
				sameVersion(h, input.version);
				if (!ownerCan(h.status, input.to, h.deal))
					throw cannot("This home cannot be changed that way now.");
				const version = h.version + 1;
				await tx
					.update(homes)
					.set({ status: input.to, version })
					.where(eq(homes.id, h.id));
				const words = { live: "shown again", paused: "paused", sold: "marked as sold", rented: "marked as rented" };
				await log(tx, {
					actorId: me.id,
					action: `home.${input.to}`,
					subjectId: h.id,
					text: `${h.title} was ${words[input.to]}`,
					prev: prevOf(h, ["status"]),
				});
				return { id: h.id, version, status: input.to };
			}),
		),

	/** a home that was never live can be deleted; a live one is paused or marked sold instead */
	remove: protectedProcedure
		.input(z.object({ id, version: z.number().int() }))
		.handler(({ context: { db, me }, input }) =>
			db.transaction(async (tx) => {
				const h = await lockHome(tx, input.id);
				if (h.ownerId !== me.id) throw notFound();
				sameVersion(h, input.version);
				if (!DELETABLE.includes(h.status))
					throw cannot("A home that was live cannot be deleted. Pause it or mark it as sold.");
				await tx.delete(homes).where(eq(homes.id, h.id));
				await log(tx, {
					actorId: me.id,
					action: "home.deleted",
					subjectId: h.id,
					text: `${h.title} was deleted`,
				});
				return { id: h.id };
			}),
		),

	undo: protectedProcedure
		.input(z.object({ id }))
		.handler(({ context: { db, me }, input }) =>
			db.transaction(async (tx) => {
				const h = await lockHome(tx, input.id);
				if (h.ownerId !== me.id) throw notFound();
				return undoHome(tx, me.id, input.id);
			}),
		),
};
