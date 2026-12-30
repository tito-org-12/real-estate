"use client";
/* The dashboard's data, from the API, in the dashboard's shapes (dash-types.ts). useMine() reads this. */
import { useQuery } from "@tanstack/react-query";
import type { AppRouterClient } from "@my-better-t-app/api/routers/index";
import { client } from "@/utils/orpc";
import type {
	DashHome,
	DashType,
	HomeStatus,
	Lead,
	Member,
	Role,
	Stage,
	Talk,
	Visit,
	VisitStatus,
} from "./dash-types";
import { dayOffset, hourOf, when } from "./from-api";
import { useHomesById, useSavedIds, useTalks, useVisits } from "./hooks";
import { useStore } from "./store";
import type { Home } from "./types";

type Out<T extends (...a: never[]) => unknown> = Awaited<ReturnType<T>>;
type MyHome = Out<AppRouterClient["myHomes"]["list"]>[number];
type ApiLead = Out<AppRouterClient["enquiries"]["list"]>[number];
type ApiVisit = Out<AppRouterClient["visits"]["list"]>[number];
type ApiTalk = Out<AppRouterClient["talk"]["list"]>[number];
export type ApiMe = NonNullable<Out<AppRouterClient["me"]["get"]>>;

export const STATUS_TO: Record<string, HomeStatus> = {
	in_review: "In review",
	live: "Live",
	needs_changes: "Needs changes",
	paused: "Paused",
	hidden: "Hidden",
	sold: "Sold",
	rented: "Rented",
};
export const STATUS_FROM: Record<HomeStatus, string> = {
	"In review": "in_review",
	Live: "live",
	"Needs changes": "needs_changes",
	Paused: "paused",
	Hidden: "hidden",
	Sold: "sold",
	Rented: "rented",
};
export const DASH_TYPE: Record<string, DashType> = {
	house: "House",
	apartment: "Apartment",
	land: "Land",
	commercial: "Commercial",
};
export const DASH_TYPE_FROM: Record<DashType, "house" | "apartment" | "land" | "commercial"> = {
	House: "house",
	Apartment: "apartment",
	Land: "land",
	Commercial: "commercial",
};
const SITE_TYPE: Record<string, DashType> = {
	Houses: "House",
	Apartments: "Apartment",
	Land: "Land",
	Commercial: "Commercial",
};
const cap = <T extends string>(s: string) => (s.charAt(0).toUpperCase() + s.slice(1)) as T;

/** one of my homes, with everything (the owner sees the parcel number and the exact point) */
export function myHomeToDash(h: MyHome, ownerName: string): DashHome {
	return {
		id: h.id,
		ownerId: h.ownerId,
		owner: ownerName,
		version: h.version,
		title: h.title,
		district: h.district,
		sector: h.sector,
		type: DASH_TYPE[h.type] ?? "House",
		deal: h.deal === "rent" ? "Rent" : "Sale",
		price: h.price,
		was: h.wasPrice ?? undefined,
		priceOnRequest: h.priceOnRequest,
		deposit: h.deposit ?? undefined,
		beds: h.beds,
		baths: h.baths,
		size: h.size,
		furnished: h.furnished,
		garden: h.garden,
		status: STATUS_TO[h.status] ?? "In review",
		reason: h.reason ?? undefined,
		agent: h.agentName,
		views: h.stats.views,
		checked: h.titleChecked,
		pending: h.changeWaiting || undefined,
		promotedUntil: h.promotedUntil && new Date(h.promotedUntil).getTime() > Date.now() ? new Date(h.promotedUntil).getTime() : undefined,
		promoteWaiting: h.promoteWaiting ?? undefined,
		upi: h.upi ?? undefined,
		desc: h.description,
		photos: h.photos.length,
		photoList: h.photos,
		cover: h.photos[0]?.publicId,
		lat: h.lat,
		lng: h.lng,
	};
}

/** someone else's home (saved, or one I asked to visit), from the public shape */
export function publicToDash(h: Home): DashHome {
	const [sector = "", district = ""] = h.place.split(", ");
	return {
		id: h.id,
		ownerId: h.contact.id,
		owner: h.contact.name,
		title: h.title,
		district,
		sector,
		type: SITE_TYPE[h.type] ?? "House",
		deal: h.deal === "Rent" ? "Rent" : "Sale",
		price: h.amount,
		was: h.was,
		priceOnRequest: h.priceOnRequest,
		deposit: h.deposit,
		beds: h.beds,
		baths: h.baths,
		size: h.m2,
		furnished: h.furnished,
		garden: h.garden,
		status: STATUS_TO[h.status] ?? "Live",
		views: 0,
		checked: h.checked,
		cover: h.photos[0],
	};
}

const leadOf = (l: ApiLead): Lead => ({
	id: l.id,
	buyerId: l.buyerId,
	agentId: l.agentId,
	conversationId: l.conversationId,
	name: l.buyerName || "Someone",
	phone: l.buyerPhone ?? "",
	home: l.homeId,
	stage: cap<Stage>(l.stage),
	agent: l.agentName ?? "",
	time: when(l.createdAt),
	msg: l.message,
	note: l.note,
});

const visitOf = (v: ApiVisit, me: string): Visit => ({
	id: v.id,
	home: v.homeId,
	startsAt: new Date(v.startsAt).toISOString(),
	mine: v.role,
	buyer: v.role === "visitor" ? me : v.withName,
	host: v.role === "host" ? me : v.withName,
	day: dayOffset(v.startsAt),
	time: hourOf(v.startsAt),
	status: cap<VisitStatus>(v.status),
});

const talkOf = (t: ApiTalk): Talk => ({
	id: t.id,
	with: t.withName || "Someone",
	homeId: t.homeId,
	about: t.homeTitle ?? "",
	time: when(t.lastMessageAt),
	preview: t.preview,
	unread: t.unread,
});

/** my plan, its limits and my payments (dashboard Plan) */
export const usePlan = () => {
	const user = useStore((s) => s.user);
	return useQuery({
		queryKey: ["plan"],
		enabled: user,
		queryFn: () => client.plan.mine(),
	});
};

export const useMe = () => {
	const user = useStore((s) => s.user);
	return useQuery({
		queryKey: ["me"],
		enabled: user,
		staleTime: 60_000,
		queryFn: () => client.me.get(),
	});
};

type ApiTeam = NonNullable<Out<AppRouterClient["agency"]["mine"]>>;
const memberOf = (t: ApiTeam["team"][number]): Member => ({
	id: t.id,
	userId: t.userId ?? "",
	name: t.name,
	email: t.email,
	role: t.role === "manager" ? "Manager" : "Agent",
	status: cap<Member["status"]>(t.status),
	notAgent: !!t.userId && t.agentStatus !== "approved",
});

/** my agency and its team; null when I am not in one */
export const useAgency = (on: boolean) =>
	useQuery({ queryKey: ["agency"], enabled: on, queryFn: () => client.agency.mine() });

/** my agent profile (approved or waiting); null if I never applied */
export const useAgentMine = (on: boolean) =>
	useQuery({ queryKey: ["agent-mine"], enabled: on, queryFn: () => client.agents.mine() });

/* role: buyer and owner see their own; agent sees the homes they listed as an agent and the enquiries
   they have; agency sees its agents' homes and enquiries */
export function useDashData(role: Role) {
	const user = useStore((s) => s.user);
	const me = useMe().data ?? null;
	const as = role === "agent" || role === "agency" ? role : "owner";
	const myQ = useQuery({
		queryKey: ["my-homes", as],
		enabled: user && role !== "buyer",
		queryFn: () => client.myHomes.list({ as }),
	});
	const leadsQ = useQuery({
		queryKey: ["enquiries", as],
		enabled: user && role !== "buyer",
		refetchInterval: 60_000,
		queryFn: () => client.enquiries.list({ as }),
	});
	const agencyQ = useAgency(user && (role === "agency" || role === "agent"));
	const visitsQ = useVisits();
	const talksQ = useTalks();
	const savedIds = useSavedIds().data ?? [];
	const name = me?.name ?? "";
	const mine = (myQ.data ?? []).map((h) => myHomeToDash(h, name));
	const myIds = new Set(mine.map((h) => h.id));
	// other people's homes the dashboard shows: saved ones, and the ones I asked to visit
	const others = [
		...new Set([...savedIds, ...(visitsQ.data ?? []).map((v) => v.homeId)]),
	].filter((id) => !myIds.has(id));
	const othersQ = useHomesById(others);
	const listings = [...mine, ...(othersQ.data ?? []).map(publicToDash)];
	return {
		me,
		listings,
		mine,
		leads: (leadsQ.data ?? []).map(leadOf),
		visits: (visitsQ.data ?? []).map((v) => visitOf(v, name)),
		talks: (talksQ.data ?? []).map(talkOf),
		saved: savedIds,
		team: (agencyQ.data?.team ?? []).map(memberOf),
		agency: agencyQ.data ?? null,
		loading: !me || myQ.isLoading || leadsQ.isLoading,
	};
}

export type InboxItem = Out<AppRouterClient["ownerRequests"]["inbox"]>[number];

/** an agent's requests from owners */
export const useInbox = (on: boolean) =>
	useQuery({
		queryKey: ["request-inbox"],
		enabled: on,
		refetchInterval: 60_000,
		queryFn: () => client.ownerRequests.inbox(),
	});
