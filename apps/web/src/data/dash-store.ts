"use client";
/* What the dashboard keeps while people use it. Sample only: nothing is saved or sent.
   At integration each action calls the API and the lists come from queries. */
import { useSyncExternalStore } from "react";
import type {
	DashHome,
	Lead,
	Member,
	OwnerAsk,
	Profile,
	Role,
	SavedSearch,
	Stage,
	Talk,
	Visit,
} from "./dash-types";
import {
	ALERTS,
	LEADS,
	LISTINGS,
	PEOPLE,
	PROFILES,
	REQUESTS,
	SEARCHES,
	TALKS,
	TEAM,
	VISITS,
} from "./sample/dashboard";
import { store } from "./store";

/** the one panel open at a time */
export type Panel =
	| { k: "edit"; home: Partial<DashHome> & { id: number } }
	| { k: "lead"; id: number }
	| { k: "book"; id: number; home: number; day: number | null; time: string }
	| { k: "invite" }
	| { k: "home"; id: number }
	| { k: "help" }
	| { k: "notes" }
	| null;

/** a question before something that cannot be taken back easily */
export type Ask = {
	t: string;
	d: string;
	a: string;
	bad?: boolean;
	yes: () => void;
} | null;

type State = {
	role: Role;
	listings: DashHome[];
	leads: Lead[];
	visits: Visit[];
	talks: Talk[];
	requests: OwnerAsk[];
	team: Member[];
	saved: number[];
	compare: number[];
	searches: SavedSearch[];
	prof: Record<Role, Profile>;
	alerts: Record<Role, boolean[]>;
	/** notifications seen, per role */
	read: Partial<Record<Role, boolean>>;
	promoted: Record<number, boolean>;
	payBy: string;
	panel: Panel;
	ask: Ask;
};

const START: State = {
	role: "buyer",
	listings: LISTINGS,
	leads: LEADS,
	visits: VISITS,
	talks: TALKS,
	requests: REQUESTS,
	team: TEAM,
	saved: [1, 3, 5, 9],
	compare: [],
	searches: SEARCHES,
	prof: PROFILES,
	alerts: ALERTS,
	read: {},
	promoted: {},
	payBy: "MTN MoMo",
	panel: null,
	ask: null,
};

let state = START;
const listeners = new Set<() => void>();
const set = (next: Partial<State>) => {
	state = { ...state, ...next };
	for (const l of listeners) l();
};
const subscribe = (l: () => void) => {
	listeners.add(l);
	return () => listeners.delete(l);
};

export function useDash<T>(pick: (s: State) => T): T {
	return useSyncExternalStore(
		subscribe,
		() => pick(state),
		() => pick(START),
	);
}

const ROLE_KEY = "im-dash-role";
const nextId = (xs: { id: number }[]) =>
	Math.max(0, ...xs.map((x) => x.id)) + 1;
const swap = <T extends { id: number }>(xs: T[], id: number, p: Partial<T>) =>
	xs.map((x) => (x.id === id ? { ...x, ...p } : x));

export const dash = {
	get: () => state,
	me: () => PEOPLE[state.role],
	/** the sample role; at integration it comes from the session */
	setRole(role: Role) {
		set({ role, panel: null, ask: null, compare: [] });
		try {
			sessionStorage.setItem(ROLE_KEY, role);
		} catch {}
	},
	restoreRole() {
		try {
			const r = sessionStorage.getItem(ROLE_KEY) as Role | null;
			if (r && r in PEOPLE && r !== state.role) set({ role: r });
		} catch {}
	},
	open: (panel: Panel) => set({ panel, ask: null }),
	close: () => set({ panel: null, ask: null }),
	confirm: (ask: Ask) => set({ ask }),
	closeAsk: () => set({ ask: null }),
	set: (p: Partial<State>) => set(p),
	/** change data and offer Undo */
	act(patch: Partial<State>, text: string) {
		const before: Partial<State> = {};
		for (const k of Object.keys(patch) as (keyof State)[])
			(before as Record<string, unknown>)[k] = state[k];
		const panel = state.panel?.k === "home" ? null : state.panel;
		set({ ...patch, ask: null, panel });
		store.say(text, "Undo", () => set(before));
	},
	home: (id: number) => state.listings.find((l) => l.id === id),
	setListing: (id: number, p: Partial<DashHome>, text: string) =>
		dash.act({ listings: swap(state.listings, id, p) }, text),
	setLead: (id: number, p: Partial<Lead>) =>
		set({ leads: swap(state.leads, id, p) }),
	moveLead: (l: Lead, stage: Stage) =>
		dash.act(
			{ leads: swap(state.leads, l.id, { stage }) },
			`${l.name} moved to ${stage}.`,
		),
	setVisit: (id: number, p: Partial<Visit>, text: string) =>
		dash.act({ visits: swap(state.visits, id, p) }, text),
	setMember: (
		name: string,
		p: Partial<Member>,
		text: string,
		more: Partial<State> = {},
	) =>
		dash.act(
			{
				team: state.team.map((t) => (t.name === name ? { ...t, ...p } : t)),
				...more,
			},
			text,
		),
	/** a home sent for checking; returns nothing, the panel closes */
	saveHome(row: DashHome) {
		const old = row.id ? dash.home(row.id) : undefined;
		const live = old?.status === "Live";
		const next: DashHome = {
			...row,
			status: live ? "Live" : "In review",
			pending: live || undefined,
			reason: undefined,
			was: live && old && row.price < old.price ? old.price : row.was,
		};
		set({
			panel: null,
			listings: old
				? swap(state.listings, row.id, next)
				: [
						{ ...next, id: nextId(state.listings), views: 0 },
						...state.listings,
					],
		});
		store.say(
			live
				? "Sent for checking. The current version stays live until then."
				: "Sent for checking. We reply within 24 hours.",
		);
	},
	/** opens or starts the conversation; returns its id */
	talk(other: string, about: string) {
		const me = dash.me().name;
		const t = state.talks.find(
			(x) =>
				[x.a, x.b].includes(me) &&
				[x.a, x.b].includes(other) &&
				x.about === about,
		);
		if (t) {
			set({ panel: null });
			return t.id;
		}
		const id = nextId(state.talks);
		set({
			panel: null,
			talks: [
				{ id, a: other, b: me, about, time: "Now", msgs: [] },
				...state.talks,
			],
		});
		return id;
	},
	readTalk(id: number) {
		const me = dash.me().name;
		const t = state.talks.find((x) => x.id === id);
		if (t?.unread === me) set({ talks: swap(state.talks, id, { unread: "" }) });
	},
	send(id: number, text: string) {
		const me = dash.me().name;
		const t = state.talks.find((x) => x.id === id);
		if (!t || !text.trim()) return;
		const other = t.a === me ? t.b : t.a;
		set({
			talks: [
				{
					...t,
					time: "Now",
					unread: other,
					msgs: [...t.msgs, [me, text.trim()]],
				},
				...state.talks.filter((x) => x.id !== id),
			],
		});
	},
	/** an agent answers an owner's request */
	replyRequest(ref: string, name: string, status: "Accepted" | "Declined") {
		const r = state.requests.find((x) => x.ref === ref);
		if (!r) return;
		const about = r.home.split(",")[0];
		const patch: Partial<State> = {
			requests: state.requests.map((x) =>
				x.ref === ref
					? {
							...x,
							agents: x.agents.map((a) =>
								a.name === name ? { ...a, status } : a,
							),
						}
					: x,
			),
		};
		if (
			status === "Accepted" &&
			!state.talks.some(
				(t) => t.a === r.owner && t.b === name && t.about === about,
			)
		)
			patch.talks = [
				{
					id: nextId(state.talks),
					a: r.owner,
					b: name,
					about,
					time: "Now",
					unread: r.owner,
					msgs: [
						[
							name,
							`Hello ${r.owner.split(" ")[0]}, I have accepted your request. When can I visit the property?`,
						],
					],
				},
				...state.talks,
			];
		dash.act(
			patch,
			status === "Accepted"
				? "Accepted. You can now see the owner's phone number."
				: "Request declined.",
		);
	},
	/** the owner picks one agent; the others are told */
	chooseAgent(ref: string, name: string) {
		dash.act(
			{
				requests: state.requests.map((r) =>
					r.ref === ref
						? {
								...r,
								agents: r.agents.map((a) => ({
									...a,
									status:
										a.name === name
											? "Your agent"
											: a.status === "Declined"
												? "Declined"
												: "Not chosen",
								})),
							}
						: r,
				),
			},
			`${name} is now your agent.`,
		);
	},
	/** a buyer asks for a visit, or a host moves one */
	bookVisit(b: { id: number; home: number; day: number; time: string }) {
		const isBuyer = state.role === "buyer";
		const h = dash.home(b.home);
		const host = h?.agent || h?.owner || "";
		set({
			panel: null,
			visits: b.id
				? swap(state.visits, b.id, {
						day: b.day,
						time: b.time,
						status: isBuyer ? "Requested" : "Confirmed",
					})
				: [
						...state.visits,
						{
							id: nextId(state.visits),
							home: b.home,
							buyer: dash.me().name,
							host,
							day: b.day,
							time: b.time,
							status: "Requested",
						},
					],
		});
		store.say(
			isBuyer ? `Sent. We will tell you when ${host} answers.` : "Visit moved.",
		);
	},
	/** returns an error to show, or "" when sent */
	invite(name: string, phone: string) {
		const n = name.trim();
		if (!n || phone.replace(/\D/g, "").length < 9)
			return "Enter a name and a full phone number.";
		if (state.team.some((t) => t.name === n))
			return "This person is already in your team.";
		set({
			panel: null,
			team: [
				...state.team,
				{ name: n, phone: phone.trim(), role: "Agent", status: "Invited" },
			],
		});
		store.say(`Invite sent to ${n}.`);
		return "";
	},
	toggleSave(l: DashHome) {
		const on = state.saved.includes(l.id);
		dash.act(
			{
				saved: on
					? state.saved.filter((x) => x !== l.id)
					: [...state.saved, l.id],
				compare: state.compare.filter((x) => x !== l.id),
			},
			on ? `${l.title} removed.` : `${l.title} saved.`,
		);
	},
	setProfile: (p: Partial<Profile>) =>
		set({
			prof: {
				...state.prof,
				[state.role]: { ...state.prof[state.role], ...p },
			},
		}),
	toggleAlert(i: number) {
		const r = state.role;
		set({
			alerts: {
				...state.alerts,
				[r]: state.alerts[r].map((y, j) => (j === i ? !y : y)),
			},
		});
	},
	readNotes: () =>
		set({ read: { ...state.read, [state.role]: true }, panel: { k: "notes" } }),
};
