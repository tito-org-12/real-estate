"use client";
/* What Admin keeps while staff use it. Sample only: nothing is saved or sent.
   At integration each action calls the API (and is checked against the staff role on the server). */
import { useSyncExternalStore } from "react";
import type {
	AdminAgent,
	AdminHome,
	AdminSettings,
	AdminUser,
	LogLine,
	OwnerRequest,
	Payment,
	Post,
	Report,
	StaffMember,
	StaffRole,
} from "./admin-types";
import {
	AGENTS,
	CAN,
	HOMES,
	LOG,
	PAYS,
	POSTS,
	REPORTS,
	REQS,
	SETTINGS,
	STAFF,
	USERS,
} from "./sample/admin";
import { store } from "./store";

/** the one panel open at a time */
export type AdminPanel =
	| { k: "home"; id: number }
	| { k: "agent"; name: string }
	| { k: "req"; ref: string }
	| { k: "post"; post: Omit<Post, "by" | "when" | "status"> & Partial<Post> }
	| { k: "add" }
	| { k: "help" }
	| null;

export type AdminAsk = {
	t: string;
	d: string;
	a: string;
	bad?: boolean;
	yes: () => void;
} | null;

type State = {
	staff: StaffRole;
	homes: AdminHome[];
	agents: AdminAgent[];
	reqs: OwnerRequest[];
	users: AdminUser[];
	posts: Post[];
	reports: Report[];
	team: StaffMember[];
	pays: Payment[];
	log: LogLine[];
	settings: AdminSettings;
	panel: AdminPanel;
	ask: AdminAsk;
};

const START: State = {
	staff: "Admin",
	homes: HOMES,
	agents: AGENTS,
	reqs: REQS,
	users: USERS,
	posts: POSTS,
	reports: REPORTS,
	team: STAFF,
	pays: PAYS,
	log: LOG,
	settings: SETTINGS,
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

export function useAdmin<T>(pick: (s: State) => T): T {
	return useSyncExternalStore(
		subscribe,
		() => pick(state),
		() => pick(START),
	);
}

const ROLE_KEY = "im-admin-role";
/** replace the rows whose key matches */
export const up = <T, K extends keyof T>(
	xs: T[],
	key: K,
	id: T[K],
	p: Partial<T>,
) => xs.map((x) => (x[key] === id ? { ...x, ...p } : x));

export const admin = {
	get: () => state,
	/** the signed-in staff member: the first one with this role */
	me: () => state.team.find((t) => t.role === state.staff) ?? state.team[0],
	can: (view: string) => (CAN[state.staff] as string[]).includes(view),
	/** the sample role; at integration it comes from the session */
	setStaff(staff: StaffRole) {
		set({ staff, panel: null, ask: null });
		try {
			sessionStorage.setItem(ROLE_KEY, staff);
		} catch {}
	},
	restoreStaff() {
		try {
			const r = sessionStorage.getItem(ROLE_KEY) as StaffRole | null;
			if (r && r in CAN && r !== state.staff) set({ staff: r });
		} catch {}
	},
	open: (panel: AdminPanel) => set({ panel, ask: null }),
	close: () => set({ panel: null, ask: null }),
	confirm: (ask: AdminAsk) => set({ ask }),
	closeAsk: () => set({ ask: null }),
	set: (p: Partial<State>) => set(p),
	/** change data, write it to Team activity, close the panel and offer Undo */
	act(patch: Partial<State>, text: string) {
		const before: Partial<State> = { log: state.log };
		for (const k of Object.keys(patch) as (keyof State)[])
			(before as Record<string, unknown>)[k] = state[k];
		set({
			...patch,
			panel: null,
			ask: null,
			log: [{ text, who: admin.me().name, time: "Now" }, ...state.log].slice(
				0,
				6,
			),
		});
		store.say(`${text}.`, "Undo", () => set(before));
	},
};
