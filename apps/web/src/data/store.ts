"use client";
/* What the website keeps while people use it: sign-in, saved homes, messages, visits, the toast.
   Not real yet (no saving, no sending). At integration each action calls the API instead. */
import { useSyncExternalStore } from "react";
import { AGENTS } from "./sample/agents";
import { THREADS, UNREAD } from "./sample/messages";
import type { AgentAnswer, OwnerForm, OwnerRequest, Thread } from "./types";

type Toast = { text: string; act?: string; run?: () => void } | null;

type State = {
	user: boolean;
	saved: number[];
	threads: Thread[];
	unread: string[];
	/** home id → "Thu 3 Sep at 11:00" */
	visits: Record<number, string>;
	/** the owner's request to agents, once sent */
	ownerSent: OwnerRequest | null;
	/** saved searches, each the address of the search */
	searches: string[];
	toast: Toast;
};

let state: State = {
	user: true,
	saved: [2, 5, 9],
	threads: THREADS,
	unread: UNREAD,
	visits: {},
	ownerSent: null,
	searches: [],
	toast: null,
};

const listeners = new Set<() => void>();
const set = (next: Partial<State>) => {
	state = { ...state, ...next };
	for (const l of listeners) l();
};
const subscribe = (l: () => void) => {
	listeners.add(l);
	return () => listeners.delete(l);
};
const SERVER = state;

export function useStore<T>(pick: (s: State) => T): T {
	return useSyncExternalStore(
		subscribe,
		() => pick(state),
		() => pick(SERVER),
	);
}

let timer: ReturnType<typeof setTimeout> | undefined;

export const store = {
	get: () => state,
	/** the small message at the bottom; with an action it stays longer */
	say(text: string, act?: string, run?: () => void) {
		clearTimeout(timer);
		set({ toast: { text, act, run } });
		timer = setTimeout(() => set({ toast: null }), run ? 7000 : 4500);
	},
	hush: () => set({ toast: null }),
	signIn: () => set({ user: true }),
	signOut: () => set({ user: false }),
	toggleSave(id: number, title: string, seeSaved: () => void) {
		const before = state.saved;
		const on = before.includes(id);
		set({ saved: on ? before.filter((x) => x !== id) : [...before, id] });
		store.say(
			`${title}${on ? " removed from saved homes." : " saved."}`,
			on ? "Undo" : "See saved homes",
			on
				? () => {
						set({ saved: before, toast: null });
					}
				: seeSaved,
		);
	},
	read: (id: string) => set({ unread: state.unread.filter((x) => x !== id) }),
	/** opens (or starts) the thread with an agent, about a home or not */
	threadWith(name: string, sub: string, prop = ""): string {
		const old = state.threads.find(
			(t) => t.name === name && (!prop || t.prop === prop),
		);
		if (old) return old.id;
		const id = `new-${name}-${prop}`;
		set({
			threads: [
				{ id, name, sub, time: "", prop, preview: "No messages yet", msgs: [] },
				...state.threads,
			],
		});
		return id;
	},
	send(threadId: string, text: string) {
		const t = text.trim();
		if (!t) return;
		set({
			threads: state.threads.map((x) =>
				x.id === threadId
					? {
							...x,
							msgs: [...x.msgs, { mine: true, text: t }],
							preview: t,
							time: "Now",
						}
					: x,
			),
		});
	},
	bookVisit(homeId: number, when: string, threadId: string, text: string) {
		store.send(threadId, text);
		set({ visits: { ...state.visits, [homeId]: when } });
	},
	cancelVisit: (homeId: number) =>
		set({ visits: { ...state.visits, [homeId]: "" } }),
	restoreVisits: (visits: State["visits"]) => set({ visits, toast: null }),
	sendOwnerRequest(o: OwnerForm) {
		set({
			ownerSent: {
				...o,
				ref: "IM-OR-2050",
				answers: o.agents.map((name) => ({
					name,
					agency: AGENTS.find((a) => a.name === name)?.agency ?? "",
					status: "Waiting" as AgentAnswer,
				})),
			},
		});
	},
	/** an agent answers; an accepted request opens a conversation */
	ownerReply(name: string, status: AgentAnswer) {
		const q = state.ownerSent;
		if (!q) return;
		const ag = q.answers.find((a) => a.name === name);
		const id = `req-${name}`;
		const next: Partial<State> = {
			ownerSent: {
				...q,
				answers: q.answers.map((a) => (a.name === name ? { ...a, status } : a)),
			},
		};
		if (
			status === "Accepted" &&
			ag &&
			!state.threads.some((t) => t.id === id)
		) {
			const text = `Hello ${q.name.trim().split(" ")[0]}, I have accepted your request for the ${q.type.toLowerCase()} in ${q.sector}. When can I visit the property?`;
			next.threads = [
				{
					id,
					name,
					sub: ag.agency,
					time: "Now",
					prop: `${q.type} in ${q.sector}, ${q.district}`,
					preview: text,
					msgs: [{ mine: false, text }],
				},
				...state.threads,
			];
			next.unread = [...state.unread, id];
		}
		set(next);
	},
	chooseAgent(name: string) {
		const q = state.ownerSent;
		if (!q) return;
		set({
			ownerSent: {
				...q,
				answers: q.answers.map((b) => ({
					...b,
					status:
						b.name === name
							? "Your agent"
							: b.status === "Declined"
								? "Declined"
								: "Not chosen",
				})),
			},
		});
	},
	cancelOwnerRequest: () =>
		set({
			ownerSent: null,
			threads: state.threads.filter((t) => !t.id.startsWith("req-")),
		}),
	toggleSearch(key: string) {
		const on = state.searches.includes(key);
		set({
			searches: on
				? state.searches.filter((x) => x !== key)
				: [...state.searches, key],
		});
		store.say(
			on ? "Search removed." : "Search saved. We tell you about new homes.",
		);
	},
};
