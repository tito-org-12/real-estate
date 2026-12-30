import type { Route } from "next";
import type { Filters, HomeType } from "@/data/types";
import { searchHref } from "@/lib/link-state";

/* the second menu row: the kinds the owner chose, then Cars */
export const KINDS: [string, HomeType][] = [
	["Houses", "Houses"],
	["Apartments", "Apartments"],
	["Land", "Land"],
	["Offices and shops", "Commercial"],
];

/** Buy or Rent stay as they are */
export const kindHref = (type: HomeType, f?: Filters) =>
	searchHref({ type, deal: f?.deal ?? "Buy" }) as Route;
