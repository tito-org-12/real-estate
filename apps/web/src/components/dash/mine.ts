"use client";
/* What the signed-in person sees: their homes, enquiries, visits, conversations, the menu counts and To do. */
import {
	CalendarBlank,
	ChatCircleText,
	CreditCard,
	EnvelopeSimple,
	Gear,
	Handshake,
	Heart,
	House,
	HouseLine,
	type Icon,
	MagnifyingGlass,
	UsersThree,
} from "@phosphor-icons/react";
import type { Route } from "next";
import { useMemo } from "react";
import { dash, useDash } from "@/data/dash-store";
import type { DashHome, Role } from "@/data/dash-types";
import { DAYS, PEOPLE } from "@/data/sample/dashboard";
import { store } from "@/data/store";

export type View =
	| "home"
	| "saved"
	| "searches"
	| "listings"
	| "leads"
	| "team"
	| "requests"
	| "visits"
	| "messages"
	| "settings"
	| "plan";

export const HREF: Record<View, Route> = {
	home: "/dashboard",
	saved: "/dashboard/saved",
	searches: "/dashboard/searches",
	listings: "/dashboard/homes",
	leads: "/dashboard/enquiries",
	team: "/dashboard/team",
	requests: "/dashboard/requests",
	visits: "/dashboard/visits",
	messages: "/dashboard/messages",
	settings: "/dashboard/settings",
	plan: "/dashboard/plan",
};

export const viewOf = (path: string): View =>
	(Object.entries(HREF).find(([, h]) => h === path)?.[0] as View) ?? "home";

type Nav = [View, string, Icon, string?];
export const NAV: Record<Role, Nav[]> = {
	buyer: [
		["home", "Overview", House],
		["saved", "Saved homes", Heart, "Saved"],
		["searches", "Saved searches", MagnifyingGlass, "Searches"],
		["visits", "Visits", CalendarBlank],
		["messages", "Messages", ChatCircleText],
		["settings", "Settings", Gear],
	],
	owner: [
		["home", "Overview", House],
		["listings", "My homes", HouseLine, "Homes"],
		["leads", "Enquiries", EnvelopeSimple],
		["visits", "Visits", CalendarBlank],
		["messages", "Messages", ChatCircleText],
		["requests", "Agent requests", Handshake, "Agents"],
		["settings", "Settings", Gear],
	],
	agent: [
		["home", "Overview", House],
		["listings", "Homes", HouseLine],
		["leads", "Enquiries", EnvelopeSimple],
		["requests", "Owner requests", Handshake, "Owners"],
		["visits", "Visits", CalendarBlank],
		["messages", "Messages", ChatCircleText],
		["plan", "Plan and payments", CreditCard, "Plan"],
		["settings", "Profile", Gear],
	],
	agency: [
		["home", "Overview", House],
		["listings", "Homes", HouseLine],
		["leads", "Enquiries", EnvelopeSimple],
		["team", "Team", UsersThree],
		["plan", "Plan and payments", CreditCard, "Plan"],
		["settings", "Agency profile", Gear, "Profile"],
	],
};

export const plural = (n: number, a: string, b: string) =>
	`${n} ${n === 1 ? a : b}`;
export const ini = (n: string) =>
	n
		.split(" ")
		.map((x) => x[0])
		.slice(0, 2)
		.join("");
export const dayName = (n: number) =>
	DAYS.find((d) => d.n === n) ?? { n, d: "Monday 31 August", s: "Mon 31 Aug" };
export const priceOf = (l: { price: number; deal: string }) =>
	`Rwf ${l.price.toLocaleString("en-US")}${l.deal === "Rent" ? " a month" : ""}`;
export const specs = (l: { beds: number; type: string; size: number }) =>
	(l.beds && l.type !== "Land" ? `${l.beds} bedrooms, ` : "") +
	(l.size ? `${l.size} m²` : l.type);
const TAG: Record<string, string> = {
	New: "info",
	Requested: "line",
	"Needs changes": "alert",
};
/** a badge only marks something that needs attention; every other status is plain text */
export const tagOf = (s: string) => (TAG[s] ? `k-tag ${TAG[s]}` : "k-plain");
export const needsTag = (s: string) => s in TAG;

/** one line of To do; it either opens a page or a panel */
export type Todo = { t: string; d: string; href?: Route; run?: () => void };

export function useMine() {
	const s = useDash((x) => x);
	return useMemo(() => {
		const role = s.role;
		const me = PEOPLE[role];
		const isOwner = role === "owner";
		const isAgent = role === "agent";
		const isAgency = role === "agency";
		const isBuyer = role === "buyer";
		const home = (id: number) => s.listings.find((l) => l.id === id);
		const title = (id: number) => home(id)?.title ?? "";
		const listings = s.listings.filter((l) =>
			isOwner
				? l.owner === me.name
				: isAgent
					? l.agent === me.name
					: isAgency
						? !l.owner
						: false,
		);
		const leads = s.leads.filter((l) => {
			const h = home(l.home);
			return isOwner
				? h?.owner === me.name
				: isAgent
					? l.agent === me.name
					: isAgency
						? !h?.owner
						: false;
		});
		const visits = s.visits
			.filter((x) =>
				isBuyer
					? x.buyer === me.name
					: x.host === me.name || (isAgency && !home(x.home)?.owner),
			)
			.sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
		const talks = isAgency
			? []
			: s.talks.filter((t) => t.a === me.name || t.b === me.name);
		const unread = talks.filter((t) => t.unread === me.name);
		const newLeads = leads.filter((l) => l.stage === "New");
		const unassigned = leads.filter((l) => !l.agent);
		const asked = visits.filter((x) => x.status === "Requested");
		const fix = listings.filter((l) => l.status === "Needs changes");
		const inbox = s.requests
			.map((r) => ({ r, a: r.agents.find((a) => a.name === me.name) }))
			.filter(
				(
					x,
				): x is {
					r: (typeof s.requests)[number];
					a: NonNullable<typeof x.a>;
				} => !!x.a,
			);
		const inboxNew = inbox.filter((x) => x.a.status === "Waiting");
		const ask = s.requests.find((r) => r.owner === me.name);
		const askOk = ask ? ask.agents.filter((a) => a.status === "Accepted") : [];
		const chosen = ask?.agents.find((a) => a.status === "Your agent");
		const counts: Partial<Record<View, number>> = {
			messages: unread.length,
			visits: isBuyer ? 0 : asked.length,
			leads: isAgency ? unassigned.length : newLeads.length,
			requests: isAgent ? inboxNew.length : chosen ? 0 : askOk.length,
			listings: fix.length,
		};
		const edit = (l: DashHome) => () => dash.open({ k: "edit", home: l });
		const lead = (id: number) => () => dash.open({ k: "lead", id });
		const todo: Todo[] = [];
		const other = (t: { a: string; b: string }) =>
			t.a === me.name ? t.b : t.a;
		if (isBuyer) {
			if (unread.length)
				todo.push({
					t: plural(unread.length, "new message", "new messages"),
					d: `From ${unread.map(other).join(", ")}`,
					href: HREF.messages,
				});
			for (const l of s.saved.map(home))
				if (l?.was && l.status === "Live")
					todo.push({
						t: `${l.title} costs less now`,
						d: `From Rwf ${l.was.toLocaleString("en-US")} to Rwf ${l.price.toLocaleString("en-US")}`,
						href: HREF.saved,
					});
			for (const x of asked)
				todo.push({
					t: `Waiting for an answer about ${title(x.home)}`,
					d: `You asked to visit on ${dayName(x.day).d} at ${x.time}`,
					href: HREF.visits,
				});
		}
		if (isOwner || isAgent) {
			for (const l of fix)
				todo.push({ t: `Fix ${l.title}`, d: l.reason ?? "", run: edit(l) });
			if (isAgent)
				for (const x of inboxNew)
					todo.push({
						t: `Reply to ${x.r.owner}`,
						d: `${x.r.home}, ${x.r.left}`,
						href: HREF.requests,
					});
			if (isOwner && ask && askOk.length && !chosen)
				todo.push({
					t: `${plural(askOk.length, "agent wants", "agents want")} to help you`,
					d: ask.home,
					href: HREF.requests,
				});
			for (const l of newLeads)
				todo.push({
					t: `Answer ${l.name}`,
					d: `${title(l.home)}, ${l.time}`,
					run: lead(l.id),
				});
			for (const x of asked)
				todo.push({
					t: `Confirm a visit with ${x.buyer}`,
					d: `${title(x.home)}, ${dayName(x.day).s} at ${x.time}`,
					href: HREF.visits,
				});
		}
		if (isAgency) {
			for (const l of unassigned)
				todo.push({
					t: `Give ${l.name} an agent`,
					d: `${title(l.home)}, ${l.time}`,
					run: lead(l.id),
				});
			for (const l of fix)
				todo.push({
					t: `${l.title} needs changes`,
					d: `${l.agent || "No agent"}, ${l.reason}`,
					href: HREF.listings,
				});
			for (const t of s.team.filter((x) => x.status === "Invited"))
				todo.push({
					t: `${t.name} has not joined yet`,
					d: "Invite sent on 30 August",
					run: () => store.say(`Invite sent again to ${t.name}.`),
				});
		}
		const upcoming = visits.filter(
			(x) => x.day >= 0 && x.status !== "Cancelled",
		);
		const live = listings.filter((l) => l.status === "Live");
		return {
			s,
			role,
			me,
			isOwner,
			isAgent,
			isAgency,
			isBuyer,
			home,
			title,
			other,
			listings,
			leads,
			visits,
			talks,
			inbox,
			ask,
			askOk,
			chosen,
			counts,
			todo,
			upcoming,
			live,
			views: listings.reduce((n, l) => n + l.views, 0),
			nav: NAV[role],
		};
	}, [s]);
}
