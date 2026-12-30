/* Public calls about homes: search, map pins, one home, "Show number", and counting views and clicks.
   Only live homes are found. The columns sent are listed in homes/dto.ts. */
import { agents, homeStats, homes, user } from "@my-better-t-app/db/schema";
import { and, asc, count, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { publicHomes, withPhotos } from "../homes/dto";
import { filters, where } from "../homes/search";
import { PUBLIC_STATUSES } from "../homes/status";
import { publicProcedure } from "../index";
import { cannot, notFound } from "../lib/errors";
import { allow, limit } from "../lib/limit";
import { can } from "../permissions";

export const MAX_PAGE_SIZE = 48;
const MAX_PINS = 500;

const today = () =>
	new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Kigali" });

async function bump(
	db: Parameters<typeof withPhotos>[0],
	homeId: string,
	kind: "view" | "whatsapp" | "call" | "number",
) {
	await db
		.insert(homeStats)
		.values({ homeId, day: today(), kind, count: 1 })
		.onConflictDoUpdate({
			target: [homeStats.homeId, homeStats.day, homeStats.kind],
			set: { count: sql`${homeStats.count} + 1` },
		});
}

export const homesRouter = {
	search: publicProcedure
		.input(
			filters.extend({
				sort: z.enum(["new", "low", "high"]).default("new"),
				page: z.number().int().min(1).max(500).default(1),
				pageSize: z.number().int().min(1).max(MAX_PAGE_SIZE).default(24),
			}),
		)
		.handler(async ({ context: { db }, input }) => {
			const w = where(input);
			// promoted homes first, then the order chosen
			const first = sql`coalesce(${homes.promotedUntil} > now(), false) desc`;
			const order =
				input.sort === "low"
					? [asc(homes.price), asc(homes.id)]
					: input.sort === "high"
						? [desc(homes.price), asc(homes.id)]
						: [desc(homes.liveAt), asc(homes.id)];
			const [rows, [total]] = await Promise.all([
				publicHomes(db)
					.where(w)
					.orderBy(first, ...order)
					.limit(input.pageSize)
					.offset((input.page - 1) * input.pageSize),
				db.select({ n: count() }).from(homes).where(w),
			]);
			return {
				items: await withPhotos(db, rows),
				total: total?.n ?? 0,
				page: input.page,
				pageSize: input.pageSize,
			};
		}),

	/** the map: up to 500 homes that match, with only what a pin needs */
	pins: publicProcedure.input(filters).handler(async ({ context: { db }, input }) => {
		const rows = await db
			.select({
				id: homes.id,
				title: homes.title,
				price: homes.price,
				priceOnRequest: homes.priceOnRequest,
				deal: homes.deal,
				lat: homes.publicLat,
				lng: homes.publicLng,
			})
			.from(homes)
			.where(where(input))
			.orderBy(desc(homes.liveAt))
			.limit(MAX_PINS + 1);
		return { pins: rows.slice(0, MAX_PINS), more: rows.length > MAX_PINS };
	}),

	/** one home. The owner and staff can also open it before it is live (a preview) */
	get: publicProcedure
		.input(z.object({ id: z.string().max(64) }))
		.handler(async ({ context: { db, me }, input }) => {
			const [row] = await publicHomes(db)
				.where(eq(homes.id, input.id));
			if (!row) throw notFound();
			const open =
				PUBLIC_STATUSES.includes(row.status) ||
				me?.id === row.ownerId ||
				can(me?.staffRole, "listings");
			if (!open) throw notFound();
			const [home] = await withPhotos(db, [row]);
			return home;
		}),

	/** a few other live homes in the same district */
	nearby: publicProcedure
		.input(z.object({ id: z.string().max(64) }))
		.handler(async ({ context: { db }, input }) => {
			const [h] = await db
				.select({ district: homes.district, deal: homes.deal })
				.from(homes)
				.where(eq(homes.id, input.id));
			if (!h) return [];
			const rows = await publicHomes(db)
				.where(
					and(
						eq(homes.status, "live"),
						eq(homes.deal, h.deal),
						eq(homes.district, h.district),
						sql`${homes.id} <> ${input.id}`,
					),
				)
				.orderBy(desc(homes.liveAt))
				.limit(4);
			return withPhotos(db, rows);
		}),

	/** "Show number": the agent's public phone if an approved agent listed it, else the owner's, for a
	    live home. Limited, so the numbers cannot be collected */
	contact: publicProcedure
		.input(z.object({ id: z.string().max(64) }))
		.handler(async ({ context: { db, me, ip }, input }) => {
			limit(`number:${me?.id ?? ip}`, 20, 60 * 60);
			const [row] = await db
				.select({
					name: sql<string>`coalesce(${agents.name}, ${user.name})`,
					phone: sql<string | null>`coalesce(${agents.phone}, ${user.phone})`,
					status: homes.status,
				})
				.from(homes)
				.innerJoin(user, eq(user.id, homes.ownerId))
				.leftJoin(agents, and(eq(agents.userId, homes.agentId), eq(agents.status, "approved")))
				.where(eq(homes.id, input.id));
			if (!row || row.status !== "live") throw notFound();
			if (!row.phone) throw cannot("The owner has not given a phone number. Send a message instead.");
			await bump(db, input.id, "number");
			return { name: row.name, phone: row.phone };
		}),

	/** count a view or a WhatsApp or call click. Never fails for the visitor */
	track: publicProcedure
		.input(
			z.object({
				id: z.string().max(64),
				kind: z.enum(["view", "whatsapp", "call"]),
			}),
		)
		.handler(async ({ context: { db, me, ip }, input }) => {
			// one count per visitor, home and kind in 30 minutes
			if (!allow(`track:${me?.id ?? ip}:${input.id}:${input.kind}`, 1, 30 * 60))
				return { ok: true };
			const [h] = await db
				.select({ status: homes.status, ownerId: homes.ownerId })
				.from(homes)
				.where(eq(homes.id, input.id));
			if (h && h.status === "live" && h.ownerId !== me?.id)
				await bump(db, input.id, input.kind);
			return { ok: true };
		}),

	/** districts and sectors with live homes for this deal, for the search suggestions */
	places: publicProcedure
		.input(z.object({ deal: z.enum(["sale", "rent"]) }))
		.handler(async ({ context: { db }, input }) => {
			const rows = await db
				.select({ district: homes.district, sector: homes.sector, n: count() })
				.from(homes)
				.where(and(eq(homes.status, "live"), eq(homes.deal, input.deal)))
				.groupBy(homes.district, homes.sector);
			const districts = new Map<string, number>();
			for (const r of rows) districts.set(r.district, (districts.get(r.district) ?? 0) + r.n);
			return {
				districts: [...districts].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n),
				sectors: rows
					.map((r) => ({ name: r.sector, district: r.district, n: r.n }))
					.sort((a, b) => b.n - a.n),
			};
		}),

	/** the homes behind a list of ids (saved homes, recently viewed), live ones only */
	byIds: publicProcedure
		.input(z.object({ ids: z.array(z.string().max(64)).max(100) }))
		.handler(async ({ context: { db }, input }) => {
			if (!input.ids.length) return [];
			const rows = await publicHomes(db)
				.where(and(inArray(homes.id, input.ids), inArray(homes.status, PUBLIC_STATUSES)));
			return withPhotos(db, rows);
		}),
};
