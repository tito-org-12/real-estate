/* Saved searches, notifications, and the job that sends new homes for saved searches.
   The job runs every 5 minutes for "straight away" searches, at 07:00 Kigali time for daily ones, and
   on Monday at 07:00 for weekly ones. It takes each due search with FOR UPDATE SKIP LOCKED, sends the
   homes that went live since lastSentAt, and moves lastSentAt in the same transaction. Two servers
   never send the same search, and the email key (search id and the time sent from) stops a repeat. */
import type { Db, Tx } from "@my-better-t-app/db";
import { homes, notifications, savedSearches } from "@my-better-t-app/db/schema";
import { and, desc, eq, gt, inArray, isNull, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { type Filters, filters, where } from "../homes/search";
import { publicHomes, withPhotos } from "../homes/dto";
import { protectedProcedure } from "../index";
import { cannot, notFound } from "../lib/errors";
import { limit } from "../lib/limit";
import { queueMail } from "../lib/mail";

const MAX_SEARCHES = 20;
const every = z.enum(["instant", "daily", "weekly", "never"]);
const id = z.string().max(64);
/** at most this many homes in one email; the email links to the search for the rest */
const PER_EMAIL = 10;

export const searchesRouter = {
	list: protectedProcedure.handler(({ context: { db, me } }) =>
		db
			.select()
			.from(savedSearches)
			.where(eq(savedSearches.userId, me.id))
			.orderBy(desc(savedSearches.createdAt)),
	),

	/** save the filters of the search page; homes already live are not sent, only new ones */
	save: protectedProcedure
		.input(z.object({ name: z.string().trim().min(1).max(80), filters, every: every.default("daily") }))
		.handler(async ({ context: { db, me }, input }) => {
			limit(`search:${me.id}`, 30, 60 * 60);
			const n = await db.$count(savedSearches, eq(savedSearches.userId, me.id));
			if (n >= MAX_SEARCHES) throw cannot(`You can save at most ${MAX_SEARCHES} searches. Delete one first.`);
			const [s] = await db
				.insert(savedSearches)
				.values({ userId: me.id, name: input.name, filters: input.filters, every: input.every })
				.returning();
			return s;
		}),

	update: protectedProcedure
		.input(z.object({ id, name: z.string().trim().min(1).max(80).optional(), every: every.optional() }))
		.handler(async ({ context: { db, me }, input }) => {
			const { id: sid, ...set } = input;
			const [s] = await db
				.update(savedSearches)
				.set(set)
				.where(and(eq(savedSearches.id, sid), eq(savedSearches.userId, me.id)))
				.returning();
			if (!s) throw notFound("This search");
			return s;
		}),

	remove: protectedProcedure.input(z.object({ id })).handler(async ({ context: { db, me }, input }) => {
		await db.delete(savedSearches).where(and(eq(savedSearches.id, input.id), eq(savedSearches.userId, me.id)));
		return { ok: true };
	}),

	/** up to 12 live homes that match my searches and went live in the last 7 days, newest first
	    (dashboard overview and "New homes for you"); empty when I have no saved searches */
	matches: protectedProcedure.handler(async ({ context: { db, me } }) => {
		const mine = await db
			.select({ id: savedSearches.id, filters: savedSearches.filters })
			.from(savedSearches)
			.where(eq(savedSearches.userId, me.id))
			.limit(MAX_SEARCHES);
		const since = new Date(Date.now() - 7 * 864e5);
		const seen = new Set<string>();
		for (const s of mine) {
			const f = filters.safeParse(s.filters);
			if (!f.success) continue;
			const rows = await db
				.select({ id: homes.id })
				.from(homes)
				.where(and(where(f.data), gt(homes.liveAt, since)))
				.orderBy(desc(homes.liveAt))
				.limit(12);
			for (const r of rows) seen.add(r.id);
		}
		if (!seen.size) return [];
		const rows = await publicHomes(db)
			.where(inArray(homes.id, [...seen]))
			.orderBy(desc(homes.liveAt))
			.limit(12);
		return withPhotos(db, rows);
	}),
};

export const notificationsRouter = {
	/** the newest 50 */
	list: protectedProcedure.handler(({ context: { db, me } }) =>
		db
			.select()
			.from(notifications)
			.where(eq(notifications.userId, me.id))
			.orderBy(desc(notifications.createdAt))
			.limit(50),
	),
	unread: protectedProcedure.handler(async ({ context: { db, me } }) => ({
		count: await db.$count(notifications, and(eq(notifications.userId, me.id), isNull(notifications.readAt))),
	})),
	readAll: protectedProcedure.handler(async ({ context: { db, me } }) => {
		await db
			.update(notifications)
			.set({ readAt: new Date() })
			.where(and(eq(notifications.userId, me.id), isNull(notifications.readAt)));
		return { ok: true };
	}),
};

/** send the new homes of due searches of this kind; returns how many emails were queued */
export async function runSearchAlerts(db: Db, kind: "instant" | "daily" | "weekly") {
	let queued = 0;
	// one search at a time, each in its own short transaction
	for (let i = 0; i < 500; i++) {
		const more = await db.transaction(async (tx) => {
			const [s] = await tx
				.select()
				.from(savedSearches)
				.where(
					and(
						eq(savedSearches.every, kind),
						// a search is due once nothing was sent for it in this run's period
						lte(
							savedSearches.lastSentAt,
							kind === "instant"
								? sql`now() - interval '4 minutes'`
								: kind === "daily"
									? sql`now() - interval '20 hours'`
									: sql`now() - interval '6 days'`,
						),
					),
				)
				.orderBy(savedSearches.lastSentAt)
				.limit(1)
				.for("update", { skipLocked: true });
			if (!s) return false;
			queued += await sendSearch(tx, s);
			return true;
		});
		if (!more) break;
	}
	return queued;
}

async function sendSearch(tx: Tx, s: typeof savedSearches.$inferSelect) {
	const now = new Date();
	const f = filters.safeParse(s.filters);
	let sent = 0;
	if (f.success) {
		const rows = await tx
			.select({ id: homes.id, title: homes.title, sector: homes.sector, district: homes.district })
			.from(homes)
			.where(and(where(f.data), gt(homes.liveAt, s.lastSentAt), lte(homes.liveAt, now)))
			.orderBy(desc(homes.liveAt))
			.limit(PER_EMAIL + 1);
		if (rows.length) {
			await queueMail(tx, {
				key: `search:${s.id}:${s.lastSentAt.toISOString()}`,
				toUserId: s.userId,
				kind: "search_match",
				data: {
					searchName: s.name,
					homes: rows.slice(0, PER_EMAIL).map((h) => ({ id: h.id, title: h.title, place: `${h.sector}, ${h.district}` })),
					more: rows.length > PER_EMAIL,
					query: searchQuery(f.data),
				},
				delay: 0,
			});
			sent = 1;
		}
	}
	// moved even when nothing matched, so the next run looks only at newer homes
	await tx.update(savedSearches).set({ lastSentAt: now }).where(eq(savedSearches.id, s.id));
	return sent;
}

/** the search page address for these filters, in the website's words (apps/web src/lib/link-state.ts
    searchHref: a value at its default is left out) */
export function searchQuery(f: Filters) {
	const q = new URLSearchParams();
	if (f.deal === "rent") q.set("deal", "Rent");
	if (f.text) q.set("text", f.text);
	if (f.type) q.set("type", { house: "Houses", apartment: "Apartments", land: "Land", commercial: "Commercial" }[f.type]);
	if (f.min) q.set("min", String(f.min));
	if (f.max) q.set("max", String(f.max));
	if (f.beds) q.set("beds", String(f.beds));
	if (f.checked) q.set("checked", "true");
	if (f.garden) q.set("garden", "true");
	if (f.furnished) q.set("furnished", "true");
	return q.toString();
}
