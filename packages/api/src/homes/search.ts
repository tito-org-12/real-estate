/* The search filters, shared by the search page and saved searches, so both match the same homes. */
import { homes } from "@my-better-t-app/db/schema";
import { and, eq, gte, ilike, lte, or, type SQL } from "drizzle-orm";
import { z } from "zod";
import { likeText } from "../lib/errors";

export const filters = z.object({
	deal: z.enum(["sale", "rent"]).default("sale"),
	text: z.string().trim().max(80).default(""),
	type: z.enum(["house", "apartment", "land", "commercial"]).optional(),
	min: z.number().int().min(0).optional(),
	max: z.number().int().min(0).optional(),
	beds: z.number().int().min(0).max(20).default(0),
	checked: z.boolean().default(false),
	garden: z.boolean().default(false),
	furnished: z.boolean().default(false),
});

export function where(f: z.infer<typeof filters>) {
	const w: SQL[] = [eq(homes.status, "live"), eq(homes.deal, f.deal)];
	if (f.text) {
		const t = likeText(f.text);
		const any = or(
			ilike(homes.title, t),
			ilike(homes.sector, t),
			ilike(homes.district, t),
		);
		if (any) w.push(any);
	}
	if (f.type) w.push(eq(homes.type, f.type));
	// a home with "price on request" has no price to compare, so a price filter leaves it out
	if (f.min !== undefined || f.max !== undefined)
		w.push(eq(homes.priceOnRequest, false));
	if (f.min !== undefined) w.push(gte(homes.price, f.min));
	if (f.max !== undefined) w.push(lte(homes.price, f.max));
	if (f.beds) w.push(gte(homes.beds, f.beds));
	if (f.checked) w.push(eq(homes.titleChecked, true));
	if (f.garden) w.push(eq(homes.garden, true));
	if (f.furnished) w.push(eq(homes.furnished, true));
	return and(...w);
}

export type Filters = z.infer<typeof filters>;
