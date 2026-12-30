/* Visits. The buyer asks for a time; the owner (the host) confirms it, moves it, or cancels.
   Times are stored as moments and shown in Kigali time. The database allows one confirmed visit
   for a home at the same time (visits_one_confirmed_idx). */
import type { Tx } from "@my-better-t-app/db";
import { homes, user, visits } from "@my-better-t-app/db/schema";
import { ORPCError } from "@orpc/server";
import { and, desc, eq, gt, lt, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import type { Me } from "../context";
import { protectedProcedure } from "../index";
import { cannot, isUnique, notFound } from "../lib/errors";
import { limit } from "../lib/limit";
import { log, takeUndo } from "../lib/log";
import { queueMail } from "../lib/mail";
import type { MailKind } from "../mail/templates";
import { ensureEnquiry } from "./enquiries";

const DAY = 864e5;
const startsAt = z.coerce
	.date()
	.refine((d) => d.getTime() > Date.now() + 30 * 60 * 1000, "Choose a time at least 30 minutes from now.")
	.refine((d) => d.getTime() < Date.now() + 90 * DAY, "Choose a time in the next 90 days.");

type Visit = typeof visits.$inferSelect;

async function lockVisit(tx: Tx, me: Me, id: string) {
	const [v] = await tx
		.select()
		.from(visits)
		.where(and(eq(visits.id, id), or(eq(visits.buyerId, me.id), eq(visits.hostId, me.id))))
		.for("update");
	if (!v) throw notFound("This visit");
	return v;
}

const homeTitle = async (tx: Tx, id: string) =>
	(await tx.query.homes.findFirst({ where: eq(homes.id, id), columns: { title: true } }))?.title ?? "";

/** tell the other person; the email waits 15 seconds so Undo can stop it */
async function tell(tx: Tx, me: Me, v: Visit, kind: MailKind, at: Date) {
	const to = v.buyerId === me.id ? v.hostId : v.buyerId;
	return queueMail(tx, {
		key: `visit:${v.id}:${kind}:${at.getTime()}:${Date.now()}`,
		toUserId: to,
		kind,
		data: { homeId: v.homeId, homeTitle: await homeTitle(tx, v.homeId), startsAt: at.toISOString() },
	});
}

const slotTaken = () =>
	new ORPCError("CONFLICT", { message: "Another visit to this home is confirmed at that time." });

/** run the update; a second confirmed visit at the same time is refused by the database */
async function guarded<T>(fn: () => Promise<T>) {
	try {
		return await fn();
	} catch (e) {
		if (isUnique(e)) throw slotTaken();
		throw e;
	}
}

export const visitsRouter = {
	list: protectedProcedure.handler(async ({ context: { db, me } }) => {
		const buyer = alias(user, "buyer");
		const host = alias(user, "host");
		const rows = await db
			.select({
				id: visits.id,
				homeId: visits.homeId,
				homeTitle: homes.title,
				district: homes.district,
				sector: homes.sector,
				startsAt: visits.startsAt,
				status: visits.status,
				buyerId: visits.buyerId,
				buyerName: buyer.name,
				hostName: host.name,
			})
			.from(visits)
			.innerJoin(homes, eq(homes.id, visits.homeId))
			.innerJoin(buyer, eq(buyer.id, visits.buyerId))
			.innerJoin(host, eq(host.id, visits.hostId))
			.where(or(eq(visits.buyerId, me.id), eq(visits.hostId, me.id)))
			.orderBy(desc(visits.startsAt))
			.limit(300);
		return rows.map(({ buyerId, buyerName, hostName, ...v }) => ({
			...v,
			/** am I the one visiting, or the one showing the home */
			role: buyerId === me.id ? ("visitor" as const) : ("host" as const),
			withName: buyerId === me.id ? hostName : buyerName,
		}));
	}),

	/** times already confirmed for a home in the next 14 days, so the visit form can grey them out */
	busy: protectedProcedure
		.input(z.object({ homeId: z.string().max(64) }))
		.handler(async ({ context: { db }, input }) => {
			const rows = await db
				.select({ startsAt: visits.startsAt })
				.from(visits)
				.where(
					and(
						eq(visits.homeId, input.homeId),
						eq(visits.status, "confirmed"),
						gt(visits.startsAt, new Date()),
						lt(visits.startsAt, new Date(Date.now() + 14 * DAY)),
					),
				);
			return rows.map((r) => r.startsAt);
		}),

	request: protectedProcedure
		.input(z.object({ id: z.string().uuid(), homeId: z.string().max(64), startsAt }))
		.handler(async ({ context: { db, me }, input }) => {
			limit(`visit:${me.id}`, 10, 60 * 60);
			return db.transaction(async (tx) => {
				const home = await tx.query.homes.findFirst({
					where: eq(homes.id, input.homeId),
					columns: { id: true, title: true, ownerId: true, status: true },
				});
				if (!home || home.status !== "live") throw notFound();
				if (home.ownerId === me.id) throw cannot("This is your own home.");
				const [made] = await tx
					.insert(visits)
					.values({
						id: input.id,
						homeId: home.id,
						buyerId: me.id,
						hostId: home.ownerId,
						startsAt: input.startsAt,
					})
					.onConflictDoNothing({ target: visits.id })
					.returning();
				if (!made) {
					// the same request sent twice
					const again = await tx.query.visits.findFirst({ where: eq(visits.id, input.id) });
					if (!again || again.buyerId !== me.id) throw cannot("This visit could not be booked. Try again.");
					return again;
				}
				await ensureEnquiry(tx, home, me, "visit");
				await queueMail(tx, {
					key: `visit:${made.id}:requested`,
					toUserId: home.ownerId,
					kind: "visit_requested",
					data: {
						homeId: home.id,
						homeTitle: home.title,
						buyerName: me.name,
						startsAt: made.startsAt.toISOString(),
					},
					delay: 60,
				});
				return made;
			});
		}),

	confirm: protectedProcedure
		.input(z.object({ id: z.string().max(64) }))
		.handler(({ context: { db, me }, input }) =>
			guarded(() =>
				db.transaction(async (tx) => {
					const v = await lockVisit(tx, me, input.id);
					if (v.hostId !== me.id) throw cannot("Only the host can confirm a visit.");
					if (v.status !== "requested") throw cannot("This visit cannot be confirmed now.");
					if (v.startsAt.getTime() < Date.now()) throw cannot("This time has passed. Move the visit first.");
					await tx.update(visits).set({ status: "confirmed" }).where(eq(visits.id, v.id));
					const mailKey = await tell(tx, me, v, "visit_confirmed", v.startsAt);
					await log(tx, {
						actorId: me.id,
						action: "visit.confirmed",
						subjectId: v.id,
						text: "A visit was confirmed",
						prev: { status: v.status, startsAt: v.startsAt.toISOString() },
						mailKey,
					});
					return { ...v, status: "confirmed" as const };
				}),
			),
		),

	/** a new time. When the visitor moves it, the host must confirm again */
	move: protectedProcedure
		.input(z.object({ id: z.string().max(64), startsAt }))
		.handler(({ context: { db, me }, input }) =>
			guarded(() =>
				db.transaction(async (tx) => {
					const v = await lockVisit(tx, me, input.id);
					if (v.status !== "requested" && v.status !== "confirmed")
						throw cannot("This visit cannot be moved now.");
					const status = v.buyerId === me.id ? "requested" : v.status;
					await tx
						.update(visits)
						.set({ startsAt: input.startsAt, status })
						.where(eq(visits.id, v.id));
					const mailKey = await tell(tx, me, v, "visit_moved", input.startsAt);
					await log(tx, {
						actorId: me.id,
						action: "visit.moved",
						subjectId: v.id,
						text: "A visit was moved",
						prev: { status: v.status, startsAt: v.startsAt.toISOString() },
						mailKey,
					});
					return { ...v, startsAt: input.startsAt, status };
				}),
			),
		),

	cancel: protectedProcedure
		.input(z.object({ id: z.string().max(64) }))
		.handler(({ context: { db, me }, input }) =>
			db.transaction(async (tx) => {
				const v = await lockVisit(tx, me, input.id);
				if (v.status !== "requested" && v.status !== "confirmed")
					throw cannot("This visit cannot be cancelled now.");
				await tx.update(visits).set({ status: "cancelled" }).where(eq(visits.id, v.id));
				const mailKey = await tell(tx, me, v, "visit_cancelled", v.startsAt);
				await log(tx, {
					actorId: me.id,
					action: "visit.cancelled",
					subjectId: v.id,
					text: "A visit was cancelled",
					prev: { status: v.status, startsAt: v.startsAt.toISOString() },
					mailKey,
				});
				return { ...v, status: "cancelled" as const };
			}),
		),

	/** the host marks a visit that happened */
	done: protectedProcedure
		.input(z.object({ id: z.string().max(64) }))
		.handler(({ context: { db, me }, input }) =>
			db.transaction(async (tx) => {
				const v = await lockVisit(tx, me, input.id);
				if (v.hostId !== me.id || v.status !== "confirmed")
					throw cannot("This visit cannot be marked as done.");
				if (v.startsAt.getTime() > Date.now()) throw cannot("This visit has not happened yet.");
				await tx.update(visits).set({ status: "done" }).where(eq(visits.id, v.id));
				return { ...v, status: "done" as const };
			}),
		),

	/** put back the last confirm, move or cancel I made, and stop its email if not sent yet */
	undo: protectedProcedure
		.input(z.object({ id: z.string().max(64) }))
		.handler(({ context: { db, me }, input }) =>
			guarded(() =>
				db.transaction(async (tx) => {
					const v = await lockVisit(tx, me, input.id);
					const prev = (await takeUndo(tx, me.id, v.id)) as {
						status?: Visit["status"];
						startsAt?: string;
					} | null;
					if (!prev?.status || !prev.startsAt) throw cannot("There is nothing to undo.");
					const back = { status: prev.status, startsAt: new Date(prev.startsAt) };
					await tx.update(visits).set(back).where(eq(visits.id, v.id));
					return { ...v, ...back };
				}),
			),
		),
};
