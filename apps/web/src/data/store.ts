"use client";
/* What the website keeps while people use it: sign-in, the toast, and the screens not on the API yet
   (saved searches). Saving homes, messages and visits call the API; their data lives
   in TanStack Query (hooks.ts), so every page sees the same answer. */
import { useSyncExternalStore } from "react";
import { client, problem, queryClient } from "@/utils/orpc";
import { BY_FROM, OWNER_TYPE_FROM } from "./from-api";
import { apiFilters } from "./from-api";
import { searchName } from "./searches";
import type { Filters, OwnerForm } from "./types";

type Toast = { text: string; act?: string; run?: () => void } | null;

type State = {
	user: boolean;
	toast: Toast;
};

let state: State = {
	/** set from the real session by SessionSync (components/providers.tsx) */
	user: false,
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

/** a new id for something the browser makes (a message, a visit), so sending twice keeps one */
export const newId = () => crypto.randomUUID();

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

	/** save or unsave; the heart changes at once and goes back if the server says no */
	async toggleSave(id: string, title: string, seeSaved: () => void) {
		const key = ["saved-ids"];
		const before = queryClient.getQueryData<string[]>(key) ?? [];
		const on = before.includes(id);
		const put = (ids: string[]) => queryClient.setQueryData(key, ids);
		put(on ? before.filter((x) => x !== id) : [id, ...before]);
		try {
			if (on) await client.saved.remove({ homeId: id });
			else await client.saved.add({ homeId: id });
		} catch (e) {
			put(before);
			return store.say(problem(e));
		}
		void queryClient.invalidateQueries({ queryKey: ["homes-by-id"] });
		store.say(
			`${title}${on ? " removed from saved homes." : " saved."}`,
			on ? "Undo" : "See saved homes",
			on
				? () => {
						store.hush();
						void store.toggleSave(id, title, seeSaved);
					}
				: seeSaved,
		);
	},

	/** write about a home: the first message starts the conversation (and the owner's enquiry) */
	async startTalk(homeId: string, body: string) {
		const r = await client.talk.start({ homeId, id: newId(), body });
		void queryClient.invalidateQueries({ queryKey: ["talks"] });
		return r.conversationId;
	},
	/** a first message to an agent from their profile; the server reuses a conversation they already have */
	async startAgentTalk(agentId: string, body: string) {
		const r = await client.talk.startWithAgent({ agentId, id: newId(), body });
		void queryClient.invalidateQueries({ queryKey: ["talks"] });
		return r.conversationId;
	},
	async send(conversationId: string, body: string) {
		const r = await client.talk.send({ conversationId, id: newId(), body });
		void queryClient.invalidateQueries({ queryKey: ["talks"] });
		void queryClient.invalidateQueries({ queryKey: ["thread", conversationId] });
		return r.message;
	},

	async requestVisit(homeId: string, startsAt: Date) {
		const v = await client.visits.request({ id: newId(), homeId, startsAt });
		void queryClient.invalidateQueries({ queryKey: ["visits"] });
		void queryClient.invalidateQueries({ queryKey: ["talks"] });
		return v;
	},
	/** cancel, with Undo for a few seconds (the email to the other person waits for it) */
	async cancelVisit(id: string, text: string) {
		try {
			await client.visits.cancel({ id });
		} catch (e) {
			return store.say(problem(e));
		}
		void queryClient.invalidateQueries({ queryKey: ["visits"] });
		store.say(text, "Undo", async () => {
			store.hush();
			try {
				await client.visits.undo({ id });
			} catch (e) {
				store.say(problem(e));
			}
			void queryClient.invalidateQueries({ queryKey: ["visits"] });
		});
	},

	/* "Ask an agent": the request lives on the API (hooks.ts useOwnerRequest) */
	async sendOwnerRequest(o: OwnerForm) {
		const num = (v: string) => Number(v.replace(/\D/g, "")) || 0;
		const rooms = o.type === "House" || o.type === "Apartment";
		await client.ownerRequests.send({
			deal: o.purpose === "Rent it out" ? "rent" : "sale",
			type: OWNER_TYPE_FROM[o.type],
			district: o.district,
			sector: o.sector.trim(),
			beds: rooms ? num(o.beds) : 0,
			size: num(o.size),
			price: num(o.price) || null,
			upi: o.upi.trim() || null,
			note: o.note.trim(),
			contactName: o.name.trim(),
			contactPhone: o.phone.trim(),
			contactEmail: o.email.trim(),
			contactBy: BY_FROM[o.contact],
			livesAbroad: o.place === "Abroad",
			agentIds: o.agents,
		});
		void queryClient.invalidateQueries({ queryKey: ["owner-request"] });
	},
	async chooseAgent(requestId: string, agentId: string, name: string) {
		try {
			await client.ownerRequests.choose({ id: requestId, agentId });
			store.say(`${name} is your agent. We told them.`);
		} catch (e) {
			store.say(problem(e));
		}
		void queryClient.invalidateQueries({ queryKey: ["owner-request"] });
	},
	async cancelOwnerRequest(requestId: string) {
		try {
			await client.ownerRequests.cancel({ id: requestId });
			void queryClient.invalidateQueries({ queryKey: ["owner-request"] });
			return true;
		} catch (e) {
			store.say(problem(e));
			return false;
		}
	},
	/** save the search on screen, or delete it when savedId is given */
	async toggleSearch(f: Filters, savedId?: string) {
		try {
			if (savedId) await client.searches.remove({ id: savedId });
			else await client.searches.save({ name: searchName(f), filters: apiFilters(f), every: "daily" });
			store.say(savedId ? "Search removed." : "Search saved. We email you new homes each day.");
		} catch (e) {
			store.say(problem(e));
		}
		void queryClient.invalidateQueries({ queryKey: ["searches"] });
		void queryClient.invalidateQueries({ queryKey: ["search-matches"] });
	},
};
