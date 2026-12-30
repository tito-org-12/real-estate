/* "What is a home worth?": the median price for each m² of live homes for sale of the same type, in
   the sector, or in the whole district when the sector has fewer than MIN_HOMES. The range is the
   25th to the 75th percentile. With fewer than MIN_HOMES anywhere, there is no estimate: the page says
   so rather than guess. Homes with "price on request" or no size are left out. */
import { homes } from "@my-better-t-app/db/schema";
import { and, asc, eq, gt, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { publicHomes, withPhotos } from "../homes/dto";
import { publicProcedure } from "../index";
import type { Tx } from "@my-better-t-app/db";

const MIN_HOMES = 5;

async function rates(db: Tx, w: SQL | undefined) {
	const perM2 = sql`${homes.price}::float8 / ${homes.size}`;
	const [r] = await db
		.select({
			n: sql<number>`count(*)::int`,
			p25: sql<number | null>`percentile_cont(0.25) within group (order by ${perM2})`,
			p50: sql<number | null>`percentile_cont(0.5) within group (order by ${perM2})`,
			p75: sql<number | null>`percentile_cont(0.75) within group (order by ${perM2})`,
		})
		.from(homes)
		.where(w);
	return r;
}

export const valueRouter = {
	estimate: publicProcedure
		.input(
			z.object({
				district: z.string().trim().min(2).max(60),
				sector: z.string().trim().max(60).default(""),
				type: z.enum(["house", "apartment", "land", "commercial"]),
				size: z.number().int().min(10).max(1_000_000),
			}),
		)
		.handler(async ({ context: { db }, input }) => {
			const base = [
				eq(homes.status, "live"),
				eq(homes.deal, "sale"),
				eq(homes.type, input.type),
				eq(homes.priceOnRequest, false),
				gt(homes.size, 0),
				gt(homes.price, 0),
				eq(homes.district, input.district),
			];
			let area: "sector" | "district" = "sector";
			let w = and(...base, eq(homes.sector, input.sector));
			let r = input.sector ? await rates(db, w) : undefined;
			if (!r || r.n < MIN_HOMES) {
				area = "district";
				w = and(...base);
				r = await rates(db, w);
			}
			if (!r || r.n < MIN_HOMES || r.p50 === null || r.p25 === null || r.p75 === null)
				return { enough: false as const, count: r?.n ?? 0, need: MIN_HOMES };
			// the 4 homes closest in size, as examples
			const near = await publicHomes(db)
				.where(w)
				.orderBy(asc(sql`abs(${homes.size} - ${input.size})`))
				.limit(4);
			const round = (n: number) => Math.round(n / 100_000) * 100_000;
			return {
				enough: true as const,
				area,
				count: r.n,
				perM2: Math.round(r.p50),
				low: round(r.p25 * input.size),
				mid: round(r.p50 * input.size),
				high: round(r.p75 * input.size),
				homes: await withPhotos(db, near),
			};
		}),
};
