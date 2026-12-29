import type { Route } from "next";
import { HOMES } from "@/data/sample/homes";
import type { Deal, Filters, HomeType } from "@/data/types";
import { searchHref } from "@/lib/link-state";

/* the second menu row: the kinds the owner chose, then Cars */
export const KINDS: [string, HomeType][] = [
	["Houses", "Houses"],
	["Apartments", "Apartments"],
	["Land", "Land"],
	["Offices and shops", "Commercial"],
];

const has = (type: HomeType, deal: Deal) =>
	HOMES.some((p) => p.type === type && p.deal === deal);

/** Buy or Rent stay as they are when there is something to show */
export const kindHref = (type: HomeType, f?: Filters) =>
	searchHref({
		type,
		deal: f && has(type, f.deal) ? f.deal : has(type, "Buy") ? "Buy" : "Rent",
	}) as Route;
