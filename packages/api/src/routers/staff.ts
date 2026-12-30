/* Admin. Each call names the page whose role may use it (permissions.ts). Staff see the private
   fields (parcel number, exact point, the owner's email and phone) because they check them. */
import {
	activityLog,
	agencies,
	agencyMembers,
	agents,
	homeChanges,
	homes,
	savedHomes,
	session,
	user,
} from "@my-better-t-app/db/schema";
import { and, asc, count, desc, eq, ilike, isNotNull, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { photosOf } from "../homes/dto";
import { homeFields } from "../homes/input";
import { staffCan } from "../homes/status";
import {
	lockHome,
	prevOf,
	replacePhotos,
	rowOf,
	sameVersion,
	undoHome,
} from "../homes/write";
import { staffProcedure } from "../index";
import { cannot, likeText, notFound } from "../lib/errors";
import { log } from "../lib/log";
import { queueMail } from "../lib/mail";
import { hideHome, OWNER_SUSPENDED, suspendUser } from "../lib/moderate";
import { idPhotoLink } from "./agents";
import { staffRequestsRouter } from "./owner-requests";
import { settingsRouter, staffTeamRouter } from "./admin";
import { staffGuidesRouter } from "./guides";
import { staffPaymentsRouter } from "./plan";
import { staffReportsRouter } from "./reports";

const id = z.string().max(64);
const version = z.number().int();
const reason = z.string().trim().min(5).max(1000);
const AGENT_SUSPENDED = "The agent's account is paused.";

const listings = staffProcedure("listings");
const users = staffProcedure("users");
const agentsPage = staffProcedure("agents");

const owner = {
	ownerName: user.name,
	ownerEmail: user.email,
	ownerPhone: user.phone,
};

export const staffRouter = {
	/** the numbers on the Admin home page */
	overview: staffProcedure("home").handler(async ({ context: { db } }) => {
		const [byStatus, [changes], [people], recent, weekly] = await Promise.all([
			db.select({ status: homes.status, n: count() }).from(homes).groupBy(homes.status),
			db.select({ n: count() }).from(homeChanges).where(eq(homeChanges.state, "open")),
			db.select({ n: count() }).from(user),
			db
				.select({
					id: activityLog.id,
					text: activityLog.text,
					action: activityLog.action,
					createdAt: activityLog.createdAt,
					actorName: user.name,
				})
				.from(activityLog)
				.leftJoin(user, eq(user.id, activityLog.actorId))
				.orderBy(desc(activityLog.createdAt))
				.limit(20),
			// homes sent in each of the last 12 weeks (weeks start on Monday, Kigali time)
			db
				.select({
					week: sql<string>`to_char(date_trunc('week', ${homes.createdAt} at time zone 'Africa/Kigali'), 'YYYY-MM-DD')`,
					n: count(),
				})
				.from(homes)
				.where(sql`${homes.createdAt} > now() - interval '12 weeks'`)
				.groupBy(sql`1`),
		]);
		const monday = (k: number) => {
			const now = new Date(Date.now() + 2 * 3600e3); // Kigali is UTC+2 all year
			const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
			d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) - 7 * k);
			return d.toISOString().slice(0, 10);
		};
		const n = (s: string) => byStatus.find((x) => x.status === s)?.n ?? 0;
		return {
			inReview: n("in_review"),
			changesWaiting: changes?.n ?? 0,
			live: n("live"),
			hidden: n("hidden"),
			people: people?.n ?? 0,
			recent,
			/** oldest first: { week: "2026-12-21" (its Monday), n } */
			weeks: Array.from({ length: 12 }, (_, i) => {
				const week = monday(11 - i);
				return { week, n: weekly.find((w) => w.week === week)?.n ?? 0 };
			}),
		};
	}),

	homes: {
		/** waiting for a check, oldest first: new homes, and edits to live homes */
		queue: listings.handler(async ({ context: { db } }) => {
			const rows = await db
				.select({ home: homes, ...owner, change: homeChanges.data, changeAt: homeChanges.createdAt })
				.from(homes)
				.innerJoin(user, eq(user.id, homes.ownerId))
				.leftJoin(
					homeChanges,
					and(eq(homeChanges.homeId, homes.id), eq(homeChanges.state, "open")),
				)
				.where(or(eq(homes.status, "in_review"), isNotNull(homeChanges.id)))
				.orderBy(asc(sql`coalesce(${homeChanges.createdAt}, ${homes.updatedAt})`))
				.limit(200);
			const photos = await photosOf(db, rows.map((r) => r.home.id));
			return rows.map((r) => ({
				...r.home,
				ownerName: r.ownerName,
				ownerEmail: r.ownerEmail,
				ownerPhone: r.ownerPhone,
				photos: photos.get(r.home.id) ?? [],
				/** an edit to a live home: what it would become */
				change: r.change,
				changeAt: r.changeAt,
			}));
		}),

		/** every home, for the Admin homes table */
		list: listings
			.input(
				z.object({
					status: z
						.enum(["in_review", "live", "needs_changes", "paused", "hidden", "sold", "rented"])
						.optional(),
					text: z.string().trim().max(80).default(""),
					page: z.number().int().min(1).max(1000).default(1),
					pageSize: z.number().int().min(1).max(100).default(50),
				}),
			)
			.handler(async ({ context: { db }, input }) => {
				const w = and(
					input.status ? eq(homes.status, input.status) : undefined,
					input.text
						? or(
								ilike(homes.title, likeText(input.text)),
								ilike(homes.sector, likeText(input.text)),
								ilike(homes.upi, likeText(input.text)),
								ilike(user.name, likeText(input.text)),
							)
						: undefined,
				);
				const [rows, [total]] = await Promise.all([
					db
						.select({ home: homes, ...owner })
						.from(homes)
						.innerJoin(user, eq(user.id, homes.ownerId))
						.where(w)
						.orderBy(desc(homes.updatedAt))
						.limit(input.pageSize)
						.offset((input.page - 1) * input.pageSize),
					db
						.select({ n: count() })
						.from(homes)
						.innerJoin(user, eq(user.id, homes.ownerId))
						.where(w),
				]);
				const photos = await photosOf(db, rows.map((r) => r.home.id));
				return {
					items: rows.map((r) => ({
						...r.home,
						ownerName: r.ownerName,
						ownerEmail: r.ownerEmail,
						ownerPhone: r.ownerPhone,
						photos: photos.get(r.home.id) ?? [],
					})),
					total: total?.n ?? 0,
				};
			}),

		/** make a new home live, or apply a waiting edit to a live home */
		approve: listings
			.input(z.object({ id, version }))
			.handler(({ context: { db, me }, input }) =>
				db.transaction(async (tx) => {
					const h = await lockHome(tx, input.id);
					sameVersion(h, input.version);
					if (h.ownerId === me.id)
						throw cannot("Another staff member must check your own home.");
					const v = h.version + 1;

					if (h.status === "in_review") {
						await tx
							.update(homes)
							.set({ status: "live", reason: null, liveAt: h.liveAt ?? new Date(), version: v })
							.where(eq(homes.id, h.id));
						const mailKey = await queueMail(tx, {
							key: `home:${h.id}:live:${v}`,
							toUserId: h.ownerId,
							kind: "home_live",
							data: { homeId: h.id, homeTitle: h.title },
						});
						await log(tx, {
							actorId: me.id,
							action: "home.approved",
							subjectId: h.id,
							text: `${h.title} is now live`,
							prev: prevOf(h, ["status", "reason", "liveAt"]),
							mailKey,
						});
						return { id: h.id, version: v, status: "live" as const };
					}

					const change = await tx.query.homeChanges.findFirst({
						where: and(eq(homeChanges.homeId, h.id), eq(homeChanges.state, "open")),
					});
					if (!change) throw cannot("This home is not waiting for a check.");
					// the edit was checked when it was sent; read it again, it is stored as JSON
					const f = homeFields.parse(change.data);
					const data = change.data as { publicLat?: number; publicLng?: number };
					await tx
						.update(homes)
						.set({
							...rowOf(f),
							lat: f.lat,
							lng: f.lng,
							...(typeof data.publicLat === "number" && typeof data.publicLng === "number"
								? { publicLat: data.publicLat, publicLng: data.publicLng }
								: {}),
							// "Was" shows only after a price drop
							wasPrice: f.price < h.price ? h.price : f.price > h.price ? null : h.wasPrice,
							version: v,
						})
						.where(eq(homes.id, h.id));
					await replacePhotos(tx, h.id, f.photos);
					await tx.update(homeChanges).set({ state: "applied" }).where(eq(homeChanges.id, change.id));
					await queueMail(tx, {
						key: `change:${change.id}:applied`,
						toUserId: h.ownerId,
						kind: "change_applied",
						data: { homeId: h.id, homeTitle: f.title },
					});
					// a lower price on a live home: tell the people who saved it
					if (h.status === "live" && !f.priceOnRequest && f.price < h.price) {
						const savers = await tx
							.select({ userId: savedHomes.userId })
							.from(savedHomes)
							.where(and(eq(savedHomes.homeId, h.id), ne(savedHomes.userId, h.ownerId)))
							.limit(2000);
						for (const s of savers)
							await queueMail(tx, {
								key: `price:${change.id}:${s.userId}`,
								toUserId: s.userId,
								kind: "price_drop",
								data: { homeId: h.id, homeTitle: f.title, price: `Rwf ${f.price.toLocaleString("en-US")}${f.deal === "rent" ? " a month" : ""}` },
							});
					}
					// applying an edit has no Undo: the old fields and photos are gone
					await log(tx, {
						actorId: me.id,
						action: "home.change_applied",
						subjectId: h.id,
						text: `Changes to ${f.title} are now live`,
					});
					return { id: h.id, version: v, status: h.status };
				}),
			),

		/** ask the owner to change something: a new home goes to "needs changes"; a waiting edit is refused */
		sendBack: listings
			.input(z.object({ id, version, reason }))
			.handler(({ context: { db, me }, input }) =>
				db.transaction(async (tx) => {
					const h = await lockHome(tx, input.id);
					sameVersion(h, input.version);
					const v = h.version + 1;
					if (h.status === "in_review") {
						await tx
							.update(homes)
							.set({ status: "needs_changes", reason: input.reason, version: v })
							.where(eq(homes.id, h.id));
						const mailKey = await queueMail(tx, {
							key: `home:${h.id}:back:${v}`,
							toUserId: h.ownerId,
							kind: "home_needs_changes",
							data: { homeId: h.id, homeTitle: h.title, reason: input.reason },
						});
						await log(tx, {
							actorId: me.id,
							action: "home.sent_back",
							subjectId: h.id,
							text: `${h.title} was sent back: ${input.reason}`,
							prev: prevOf(h, ["status", "reason"]),
							mailKey,
						});
						return { id: h.id, version: v, status: "needs_changes" as const };
					}
					const change = await tx.query.homeChanges.findFirst({
						where: and(eq(homeChanges.homeId, h.id), eq(homeChanges.state, "open")),
					});
					if (!change) throw cannot("This home is not waiting for a check.");
					await tx.update(homeChanges).set({ state: "rejected" }).where(eq(homeChanges.id, change.id));
					await tx.update(homes).set({ version: v }).where(eq(homes.id, h.id));
					await queueMail(tx, {
						key: `change:${change.id}:rejected`,
						toUserId: h.ownerId,
						kind: "change_rejected",
						data: { homeId: h.id, homeTitle: h.title, reason: input.reason },
					});
					await log(tx, {
						actorId: me.id,
						action: "home.change_rejected",
						subjectId: h.id,
						text: `Changes to ${h.title} were sent back: ${input.reason}`,
					});
					return { id: h.id, version: v, status: h.status };
				}),
			),

		/** take a live home off the site (a report, a wrong price), or show it again */
		setVisible: listings
			.input(z.object({ id, version, visible: z.boolean(), reason: reason.optional() }))
			.handler(({ context: { db, me }, input }) =>
				db.transaction(async (tx) => {
					if (!input.visible) {
						if (!input.reason) throw cannot("Say why the home is hidden.");
						return hideHome(tx, me, input.id, input.reason, input.version);
					}
					const h = await lockHome(tx, input.id);
					sameVersion(h, input.version);
					if (!staffCan(h.status, "live")) throw cannot("This home cannot be changed that way now.");
					const v = h.version + 1;
					await tx.update(homes).set({ status: "live", reason: null, version: v }).where(eq(homes.id, h.id));
					await log(tx, {
						actorId: me.id,
						action: "home.shown",
						subjectId: h.id,
						text: `${h.title} is shown again`,
						prev: prevOf(h, ["status", "reason"]),
					});
					return { id: h.id, version: v, status: "live" as const };
				}),
			),

		/** staff matched the parcel number and owner with the land title */
		setTitleChecked: listings
			.input(z.object({ id, version, checked: z.boolean() }))
			.handler(({ context: { db, me }, input }) =>
				db.transaction(async (tx) => {
					const h = await lockHome(tx, input.id);
					sameVersion(h, input.version);
					if (input.checked && !h.upi) throw cannot("This home has no parcel number to check.");
					const v = h.version + 1;
					await tx
						.update(homes)
						.set({ titleChecked: input.checked, version: v })
						.where(eq(homes.id, h.id));
					await log(tx, {
						actorId: me.id,
						action: input.checked ? "home.title_checked" : "home.title_unchecked",
						subjectId: h.id,
						text: `${h.title}: land title ${input.checked ? "checked" : "check removed"}`,
						prev: prevOf(h, ["titleChecked"]),
					});
					return { id: h.id, version: v, titleChecked: input.checked };
				}),
			),

		undo: listings
			.input(z.object({ id }))
			.handler(({ context: { db, me }, input }) =>
				db.transaction((tx) => undoHome(tx, me.id, input.id)),
			),
	},

	users: {
		list: users
			.input(
				z.object({
					text: z.string().trim().max(80).default(""),
					suspended: z.boolean().optional(),
					page: z.number().int().min(1).max(1000).default(1),
				}),
			)
			.handler(async ({ context: { db }, input }) => {
				const pageSize = 50;
				const w = and(
					input.text
						? or(
								ilike(user.name, likeText(input.text)),
								ilike(user.email, likeText(input.text)),
								ilike(user.phone, likeText(input.text)),
							)
						: undefined,
					input.suspended === undefined
						? undefined
						: input.suspended
							? isNotNull(user.suspendedAt)
							: sql`${user.suspendedAt} is null`,
				);
				const homeCount = db
					.select({ ownerId: homes.ownerId, n: count().as("n") })
					.from(homes)
					.groupBy(homes.ownerId)
					.as("home_count");
				const [rows, [total]] = await Promise.all([
					db
						.select({
							id: user.id,
							name: user.name,
							email: user.email,
							phone: user.phone,
							staffRole: user.staffRole,
							suspendedAt: user.suspendedAt,
							createdAt: user.createdAt,
							homes: sql<number>`coalesce(${homeCount.n}, 0)::int`,
						})
						.from(user)
						.leftJoin(homeCount, eq(homeCount.ownerId, user.id))
						.where(w)
						.orderBy(desc(user.createdAt))
						.limit(pageSize)
						.offset((input.page - 1) * pageSize),
					db.select({ n: count() }).from(user).where(w),
				]);
				return { items: rows, total: total?.n ?? 0 };
			}),

		/** sign the person out everywhere and hide their live homes */
		suspend: users
			.input(z.object({ id, reason }))
			.handler(({ context: { db, me }, input }) =>
				db.transaction((tx) => suspendUser(tx, me, input.id, input.reason)),
			),

		/** let the person back in, and show the homes the suspension hid */
		restore: users
			.input(z.object({ id }))
			.handler(({ context: { db, me }, input }) =>
				db.transaction(async (tx) => {
					const [u] = await tx.select().from(user).where(eq(user.id, input.id)).for("update");
					if (!u) throw notFound("This person");
					if (!u.suspendedAt) return { id: u.id, suspended: false };
					await tx.update(user).set({ suspendedAt: null }).where(eq(user.id, u.id));
					const shown = await tx
						.update(homes)
						.set({ status: "live", reason: null, version: sql`${homes.version} + 1` })
						.where(
							and(eq(homes.ownerId, u.id), eq(homes.status, "hidden"), eq(homes.reason, OWNER_SUSPENDED)),
						)
						.returning({ id: homes.id });
					await log(tx, {
						actorId: me.id,
						action: "user.restored",
						subjectId: u.id,
						text: `${u.name || u.email} was restored (${shown.length} homes shown again)`,
					});
					return { id: u.id, suspended: false, homesShown: shown.length };
				}),
			),
	},

	agents: {
		/** applications first (oldest first), then everyone else. The ID number is in full: staff check it */
		list: agentsPage
			.input(z.object({ status: z.enum(["applied", "approved", "suspended"]).optional() }).default({}))
			.handler(async ({ context: { db }, input }) => {
				const liveCount = db
					.select({ agentId: homes.agentId, n: count().as("n") })
					.from(homes)
					.where(eq(homes.status, "live"))
					.groupBy(homes.agentId)
					.as("live_count");
				return db
					.select({
						userId: agents.userId,
						slug: agents.slug,
						name: agents.name,
						email: user.email,
						phone: agents.phone,
						market: agents.market,
						agencyName: sql<string>`coalesce(${agencies.name}, ${agents.agencyName})`,
						spec: agents.spec,
						years: agents.years,
						areas: agents.areas,
						nationalId: agents.nationalId,
						hasIdPhoto: sql<boolean>`${agents.idPhotoId} is not null`,
						status: agents.status,
						reason: agents.reason,
						approvedAt: agents.approvedAt,
						createdAt: agents.createdAt,
						homes: sql<number>`coalesce(${liveCount.n}, 0)::int`,
					})
					.from(agents)
					.innerJoin(user, eq(user.id, agents.userId))
					.leftJoin(
						agencyMembers,
						and(eq(agencyMembers.userId, agents.userId), eq(agencyMembers.status, "active")),
					)
					.leftJoin(agencies, eq(agencies.id, agencyMembers.agencyId))
					.leftJoin(liveCount, eq(liveCount.agentId, agents.userId))
					.where(input.status ? eq(agents.status, input.status) : undefined)
					.orderBy(sql`${agents.status} = 'applied' desc`, asc(agents.createdAt))
					.limit(500);
			}),

		/** a link to the ID photo for 10 minutes; each opening is in the activity log */
		idPhoto: agentsPage.input(z.object({ id })).handler(async ({ context: { db, me }, input }) => {
			const a = await db.query.agents.findFirst({
				where: eq(agents.userId, input.id),
				columns: { idPhotoId: true, name: true },
			});
			if (!a?.idPhotoId) throw notFound("The ID photo");
			await log(db, {
				actorId: me.id,
				action: "agent.id_viewed",
				subjectId: input.id,
				text: `${me.name} opened the ID photo of ${a.name}`,
			});
			return { url: idPhotoLink(a.idPhotoId) };
		}),

		approve: agentsPage.input(z.object({ id })).handler(({ context: { db, me }, input }) =>
			db.transaction(async (tx) => {
				const [a] = await tx.select().from(agents).where(eq(agents.userId, input.id)).for("update");
				if (!a) throw notFound("This agent");
				if (a.status === "approved") return { status: a.status };
				if (a.status === "suspended") throw cannot("This agent is paused. Use Let back in.");
				await tx
					.update(agents)
					.set({ status: "approved", reason: null, approvedBy: me.id, approvedAt: new Date() })
					.where(eq(agents.userId, a.userId));
				const mailKey = await queueMail(tx, {
					key: `agent-approved:${a.userId}`,
					toUserId: a.userId,
					kind: "agent_approved",
					data: { slug: a.slug },
				});
				await log(tx, {
					actorId: me.id,
					action: "agent.approved",
					subjectId: a.userId,
					text: `${a.name} was approved as an agent`,
					mailKey,
				});
				return { status: "approved" as const };
			}),
		),

		/** turn down an application: it is deleted with the ID number, and they can apply again.
		    TODO: the private ID photo stays in Cloudinary; delete it with the cleanup job */
		reject: agentsPage.input(z.object({ id, reason })).handler(({ context: { db, me }, input }) =>
			db.transaction(async (tx) => {
				const [a] = await tx.select().from(agents).where(eq(agents.userId, input.id)).for("update");
				if (!a) throw notFound("This application");
				if (a.status !== "applied") throw cannot("Only an application that waits can be turned down.");
				await tx.delete(agents).where(eq(agents.userId, a.userId));
				await queueMail(tx, {
					key: `agent-rejected:${a.userId}:${Date.now()}`,
					toUserId: a.userId,
					kind: "agent_rejected",
					data: { reason: input.reason },
				});
				await log(tx, {
					actorId: me.id,
					action: "agent.rejected",
					subjectId: a.userId,
					text: `${a.name}'s agent application was turned down: ${input.reason}`,
				});
				return { ok: true };
			}),
		),

		/** pause an agent: off the public list, and the homes they listed are hidden */
		suspend: agentsPage.input(z.object({ id, reason })).handler(({ context: { db, me }, input }) =>
			db.transaction(async (tx) => {
				const [a] = await tx.select().from(agents).where(eq(agents.userId, input.id)).for("update");
				if (!a) throw notFound("This agent");
				if (a.status === "suspended") return { status: a.status, homesHidden: 0 };
				await tx
					.update(agents)
					.set({ status: "suspended", reason: input.reason })
					.where(eq(agents.userId, a.userId));
				const hidden = await tx
					.update(homes)
					.set({ status: "hidden", reason: AGENT_SUSPENDED, version: sql`${homes.version} + 1` })
					.where(and(eq(homes.agentId, a.userId), eq(homes.status, "live")))
					.returning({ id: homes.id });
				await queueMail(tx, {
					key: `agent-suspended:${a.userId}:${Date.now()}`,
					toUserId: a.userId,
					kind: "agent_suspended",
					data: { reason: input.reason },
				});
				await log(tx, {
					actorId: me.id,
					action: "agent.suspended",
					subjectId: a.userId,
					text: `${a.name} was paused as an agent (${hidden.length} homes hidden): ${input.reason}`,
				});
				return { status: "suspended" as const, homesHidden: hidden.length };
			}),
		),

		/** let a paused agent back in, and show the homes the pause hid */
		restore: agentsPage.input(z.object({ id })).handler(({ context: { db, me }, input }) =>
			db.transaction(async (tx) => {
				const [a] = await tx.select().from(agents).where(eq(agents.userId, input.id)).for("update");
				if (!a) throw notFound("This agent");
				if (a.status !== "suspended") return { status: a.status, homesShown: 0 };
				await tx
					.update(agents)
					.set({ status: "approved", reason: null })
					.where(eq(agents.userId, a.userId));
				const shown = await tx
					.update(homes)
					.set({ status: "live", reason: null, version: sql`${homes.version} + 1` })
					.where(
						and(eq(homes.agentId, a.userId), eq(homes.status, "hidden"), eq(homes.reason, AGENT_SUSPENDED)),
					)
					.returning({ id: homes.id });
				await log(tx, {
					actorId: me.id,
					action: "agent.restored",
					subjectId: a.userId,
					text: `${a.name} was let back in as an agent (${shown.length} homes shown again)`,
				});
				return { status: "approved" as const, homesShown: shown.length };
			}),
		),
	},

	requests: staffRequestsRouter,
	reports: staffReportsRouter,
	team: staffTeamRouter,
	settings: settingsRouter,
	guides: staffGuidesRouter,
	payments: staffPaymentsRouter,

	/** Team activity */
	activity: staffProcedure("home")
		.input(z.object({ before: z.number().int().optional() }).default({}))
		.handler(({ context: { db }, input }) =>
			db
				.select({
					id: activityLog.id,
					action: activityLog.action,
					subjectId: activityLog.subjectId,
					text: activityLog.text,
					createdAt: activityLog.createdAt,
					actorName: user.name,
					actorRole: user.staffRole,
				})
				.from(activityLog)
				.leftJoin(user, eq(user.id, activityLog.actorId))
				.where(
					and(
						isNotNull(user.staffRole),
						input.before ? sql`${activityLog.id} < ${input.before}` : undefined,
					),
				)
				.orderBy(desc(activityLog.id))
				.limit(50),
		),
};
