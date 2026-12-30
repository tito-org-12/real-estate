/* Saved searches between the search page's filters and the API's: names, descriptions, and telling
   whether the search on screen is already saved. */
import { apiFilters, DEAL_TO, TYPE_TO } from "./from-api";
import { short } from "./format";
import { type Filters, NO_FILTERS } from "./types";

export type Every = "instant" | "daily" | "weekly" | "never";
export const EVERY_WORD: Record<Every, string> = {
	instant: "Straight away",
	daily: "Every day",
	weekly: "Every week",
	never: "Never",
};

type ApiFilters = ReturnType<typeof apiFilters>;

/** the API's filters as the search page holds them */
export function siteFilters(a: Record<string, unknown>): Filters {
	const n = (v: unknown) => (typeof v === "number" && v > 0 ? String(v) : "");
	const type = typeof a.type === "string" ? TYPE_TO[a.type as keyof typeof TYPE_TO] : undefined;
	return {
		...NO_FILTERS,
		deal: DEAL_TO[a.deal === "rent" ? "rent" : "sale"],
		text: typeof a.text === "string" ? a.text : "",
		type: type ?? "All",
		min: n(a.min),
		max: n(a.max),
		beds: typeof a.beds === "number" ? a.beds : 0,
		checked: a.checked === true,
		garden: a.garden === true,
		furnished: a.furnished === true,
	};
}

/** the same search, whatever the order of its parts and the sort chosen */
export const searchKey = (f: ApiFilters | Filters) => {
	const a = "sort" in f ? apiFilters(f) : f;
	return [a.deal, a.text.toLowerCase(), a.type ?? "", a.min ?? "", a.max ?? "", a.beds, a.checked, a.garden, a.furnished].join("|");
};

/** "Houses to buy in Kacyiru" */
export function searchName(f: Filters) {
	const what = f.type === "All" ? "Homes" : f.type;
	const deal = f.deal === "Rent" ? "to rent" : "to buy";
	const where = f.text.trim() ? ` in ${f.text.trim()}` : "";
	return `${what} ${deal}${where}`.slice(0, 80);
}

/** "3+ bedrooms, up to Rwf 80M, land title checked" */
export function searchWhat(f: Filters) {
	const min = Number(f.min) || 0;
	const max = Number(f.max) || 0;
	const parts = [
		min && max ? `Rwf ${short(min)} to ${short(max)}` : min ? `From Rwf ${short(min)}` : max ? `Up to Rwf ${short(max)}` : "",
		f.beds ? `${f.beds}+ bedrooms` : "",
		f.checked ? "Land title checked" : "",
		f.garden ? "Garden" : "",
		f.furnished ? "Furnished" : "",
	].filter(Boolean);
	return parts.length ? parts.join(", ") : "Any price and size";
}
