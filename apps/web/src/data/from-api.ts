/* API rows (packages/api) into the design's shapes (types.ts). The API speaks in its own words
   (sale, house, in_review); pages keep the design's words. */
import type { AppRouterClient } from "@my-better-t-app/api/routers/index";
import { toXY } from "./geo";
import type { Agent, AgentAnswer, Deal, Filters, Guide, Home, HomeType, OwnerForm, OwnerRequest } from "./types";

type Out<T extends (...a: never[]) => unknown> = Awaited<ReturnType<T>>;
export type ApiHome = NonNullable<Out<AppRouterClient["homes"]["get"]>>;

export const DEAL_TO: Record<"sale" | "rent", Deal> = { sale: "Buy", rent: "Rent" };
export const DEAL_FROM: Record<Deal, "sale" | "rent"> = { Buy: "sale", Rent: "rent" };
export const TYPE_TO: Record<"house" | "apartment" | "land" | "commercial", HomeType> = {
	house: "Houses",
	apartment: "Apartments",
	land: "Land",
	commercial: "Commercial",
};
export const TYPE_FROM: Record<HomeType, "house" | "apartment" | "land" | "commercial"> = {
	Houses: "house",
	Apartments: "apartment",
	Land: "land",
	Commercial: "commercial",
};

/** the search filters in the API's words */
export function apiFilters(f: Filters) {
	const min = Number(f.min) || undefined;
	const max = Number(f.max) || undefined;
	return {
		deal: DEAL_FROM[f.deal],
		text: f.text.trim(),
		type: f.type === "All" ? undefined : TYPE_FROM[f.type],
		min,
		max,
		beds: f.beds,
		checked: f.checked,
		garden: f.garden,
		furnished: f.furnished,
	};
}

const iso = (d: Date | string | null | undefined) =>
	d ? (typeof d === "string" ? d : d.toISOString()) : undefined;

export function homeFromApi(h: ApiHome): Home {
	const [x, y] = toXY(h.lat, h.lng);
	return {
		id: h.id,
		title: h.title,
		place: `${h.sector}, ${h.district}`,
		deal: DEAL_TO[h.deal],
		amount: h.price,
		was: h.wasPrice ?? undefined,
		priceOnRequest: h.priceOnRequest,
		deposit: h.deposit ?? undefined,
		beds: h.beds,
		baths: h.baths,
		m2: h.size,
		type: TYPE_TO[h.type],
		label: h.photos[0]?.alt || h.title,
		checked: h.titleChecked,
		promoted: h.promoted || undefined,
		garden: h.garden,
		furnished: h.furnished,
		photos: h.photos.map((p) => p.publicId),
		x,
		y,
		lat: h.lat,
		lng: h.lng,
		description: h.description,
		status: h.status,
		// an approved agent who listed it is the contact, with their profile; otherwise the owner
		contact: h.agentSlug
			? { id: h.ownerId, name: h.agentName || "The agent", sub: "Agent", slug: h.agentSlug }
			: { id: h.ownerId, name: h.ownerName || "The owner", sub: "Owner" },
		liveAt: iso(h.liveAt),
	};
}

/** "Today", "Yesterday", "3 Sep" or "09:41" for a time */
export function when(d: Date | string | null | undefined) {
	if (!d) return "";
	const t = new Date(d);
	const now = new Date();
	const kigali = (x: Date) => x.toLocaleDateString("en-CA", { timeZone: "Africa/Kigali" });
	if (kigali(t) === kigali(now))
		return t.toLocaleTimeString("en-GB", { timeZone: "Africa/Kigali", hour: "2-digit", minute: "2-digit" });
	const y = new Date(now.getTime() - 864e5);
	if (kigali(t) === kigali(y)) return "Yesterday";
	return t.toLocaleDateString("en-GB", { timeZone: "Africa/Kigali", day: "numeric", month: "short" });
}

const TZ = "Africa/Kigali";
const ymdOf = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ });
const dayNum = (ymd: string) => {
	const [y = 0, m = 1, d = 1] = ymd.split("-").map(Number);
	return Date.UTC(y, m - 1, d) / 864e5;
};

/** days from today in Kigali: 0 today, 1 tomorrow, -2 two days ago */
export const dayOffset = (d: Date | string) =>
	dayNum(ymdOf(new Date(d))) - dayNum(ymdOf(new Date()));

/** "11:00", Kigali time */
export const hourOf = (d: Date | string) =>
	new Date(d).toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });

/** a day n days from today: "Monday 31 August" and "Mon 31 Aug" */
export function dayWords(n: number) {
	const t = new Date(Date.now() + n * 864e5);
	const o = (x: Intl.DateTimeFormatOptions) => t.toLocaleDateString("en-GB", { timeZone: TZ, ...x });
	return {
		n,
		d: `${o({ weekday: "long" })} ${o({ day: "numeric" })} ${o({ month: "long" })}`,
		s: `${o({ weekday: "short" })} ${o({ day: "numeric" })} ${o({ month: "short" })}`,
	};
}

/** the moment for day n from today at "HH:MM", Kigali time (UTC+2, no summer time) */
export const momentOf = (n: number, hour: string) =>
	new Date(`${ymdOf(new Date(Date.now() + n * 864e5))}T${hour}:00+02:00`);

type ApiAgent = Awaited<ReturnType<AppRouterClient["agents"]["list"]>>[number];
const SPEC_TO: Record<string, Agent["spec"]> = {
	house: "Houses",
	apartment: "Apartments",
	land: "Land",
	commercial: "Commercial",
	all: "All kinds of homes",
};
export const SPEC_FROM: Record<string, "house" | "apartment" | "land" | "commercial" | "all"> = {
	Houses: "house",
	Apartments: "apartment",
	Land: "land",
	Commercial: "commercial",
	"All kinds of homes": "all",
};

export const agentFromApi = (a: ApiAgent): Agent => ({
	userId: a.userId,
	slug: a.slug,
	name: a.name,
	agency: a.agency,
	spec: SPEC_TO[a.spec] ?? "All kinds of homes",
	city: a.market,
	areas: a.areas,
	years: a.years,
	langs: a.langs,
	phone: a.phone,
	about: a.about,
});

type ApiRequest = NonNullable<Out<AppRouterClient["ownerRequests"]["mine"]>>;
export const ANSWER: Record<string, AgentAnswer> = {
	waiting: "Waiting",
	accepted: "Accepted",
	declined: "Declined",
	no_reply: "No reply",
	chosen: "Your agent",
	not_chosen: "Not chosen",
};
const OWNER_TYPE: Record<string, OwnerForm["type"]> = {
	house: "House",
	apartment: "Apartment",
	land: "Land",
	commercial: "Commercial",
};
export const OWNER_TYPE_FROM: Record<OwnerForm["type"], "house" | "apartment" | "land" | "commercial"> = {
	House: "house",
	Apartment: "apartment",
	Land: "land",
	Commercial: "commercial",
};
const BY: Record<string, OwnerForm["contact"]> = { whatsapp: "WhatsApp", call: "Phone call", email: "Email" };
export const BY_FROM: Record<OwnerForm["contact"], "whatsapp" | "call" | "email"> = {
	WhatsApp: "whatsapp",
	"Phone call": "call",
	Email: "email",
};

export const requestFromApi = (r: ApiRequest): OwnerRequest => ({
	id: r.id,
	ref: r.ref,
	open: r.status === "open",
	purpose: r.deal === "rent" ? "Rent it out" : "Sell it",
	type: OWNER_TYPE[r.type] ?? "House",
	district: r.district,
	sector: r.sector,
	beds: r.beds ? String(r.beds) : "",
	size: r.size ? String(r.size) : "",
	price: r.price ? r.price.toLocaleString("en-US") : "",
	upi: r.upi ?? "",
	note: r.note,
	name: r.contactName,
	phone: r.contactPhone,
	email: r.contactEmail,
	contact: BY[r.contactBy] ?? "WhatsApp",
	place: r.livesAbroad ? "Abroad" : "In Rwanda",
	agents: r.agents.map((a) => a.agentId),
	consent: true,
	answers: r.agents.map((a) => ({
		id: a.agentId,
		name: a.name,
		agency: a.agency,
		slug: a.slug,
		status: ANSWER[a.status] ?? "Waiting",
		conversationId: a.conversationId,
	})),
});

type ApiGuide = Awaited<ReturnType<AppRouterClient["guides"]["get"]>>;
const CAT_TO = { buying: "Buying", selling: "Selling", renting: "Renting" } as const;
export const guideFromApi = (g: ApiGuide): Guide => ({
	slug: g.slug,
	cat: CAT_TO[g.cat],
	date: g.publishedAt
		? new Date(g.publishedAt).toLocaleDateString("en-GB", { timeZone: "Africa/Kigali", day: "numeric", month: "short", year: "numeric" })
		: "",
	pic: g.cover,
	title: g.title,
	excerpt: g.excerpt,
	cta: g.cta,
	to: g.to,
	parts: g.parts,
});
