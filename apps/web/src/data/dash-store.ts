"use client";
/* What the dashboard keeps while people use it: the role being looked at, the open panel and question,
   the homes picked to compare, and drafts. The data itself comes from the API (dash-data.ts); the actions
   here call the API, then refresh the queries. Changes that can be undone offer Undo for a few seconds. */
import { useSyncExternalStore } from "react";
import type { AppRouterClient } from "@my-better-t-app/api/routers/index";
import { client, problem, queryClient } from "@/utils/orpc";
import { DASH_TYPE, STATUS_FROM } from "./dash-data";
import type {
	DashHome,
	HomeStatus,
	Lead,
	Member,
	Profile,
	Role,
	Stage,
	Visit,
} from "./dash-types";
import { momentOf } from "./from-api";
import { store } from "./store";

type Out<T extends (...a: never[]) => unknown> = Awaited<ReturnType<T>>;
type MyHome = Out<AppRouterClient["myHomes"]["list"]>[number];
type ApiLead = Out<AppRouterClient["enquiries"]["list"]>[number];
export type SaveInput = Parameters<AppRouterClient["myHomes"]["save"]>[0];

/** the one panel open at a time */
export type Panel =
	| { k: "edit"; home: Partial<DashHome> & { id: string } }
	| { k: "lead"; id: string }
	| { k: "book"; id: string; home: string; day: number | null; time: string }
	| { k: "invite" }
	| { k: "home"; id: string }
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

	compare: string[];
	/** the settings form while it is being edited; filled from the person when it opens */
	prof: Record<Role, Profile>;
	panel: Panel;
	ask: Ask;
};

const NO_PROFILE: Profile = { name: "", phone: "", email: "", lang: "Kinyarwanda" };

const START: State = {
	role: "buyer",
	compare: [],
	prof: { buyer: NO_PROFILE, owner: NO_PROFILE, agent: NO_PROFILE, agency: NO_PROFILE },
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
const refresh = (...keys: string[]) => {
	for (const k of keys) void queryClient.invalidateQueries({ queryKey: [k] });
};
/** my home as the server last sent it (for its version), from whichever role's list has it */
const myHome = (id: string) =>
	queryClient
		.getQueriesData<MyHome[]>({ queryKey: ["my-homes"] })
		.flatMap(([, xs]) => xs ?? [])
		.find((h) => h.id === id);
/** the API's word for whose enquiries the dashboard shows now */
const asOf = (r: Role) => (r === "agent" || r === "agency" ? r : "owner");

/** run a call; a refusal shows the server's words and returns false */
async function call(fn: () => Promise<unknown>) {
	try {
		await fn();
		return true;
	} catch (e) {
		store.say(problem(e));
		return false;
	}
}

/** the note is saved a moment after the typing stops, not on every key */
const noteTimers = new Map<string, ReturnType<typeof setTimeout>>();

export const dash = {
	get: () => state,
	/** the role being looked at; useMine() keeps it to the roles the person has */
	setRole(role: Role) {
		set({ role, panel: null, ask: null, compare: [] });
		try {
			sessionStorage.setItem(ROLE_KEY, role);
		} catch {}
	},
	restoreRole() {
		try {
			const r = sessionStorage.getItem(ROLE_KEY) as Role | null;
			if (r && r in START.prof && r !== state.role) set({ role: r });
		} catch {}
	},
	open: (panel: Panel) => set({ panel, ask: null }),
	close: () => set({ panel: null, ask: null }),
	confirm: (ask: Ask) => set({ ask }),
	closeAsk: () => set({ ask: null }),
	set: (p: Partial<State>) => set(p),
	/** change screen state (not data) and offer Undo */
	act(patch: Partial<State>, text: string) {
		const before: Partial<State> = {};
		for (const k of Object.keys(patch) as (keyof State)[])
			(before as Record<string, unknown>)[k] = state[k];
		const panel = state.panel?.k === "home" ? null : state.panel;
		set({ ...patch, ask: null, panel });
		store.say(text, "Undo", () => set(before));
	},

	/** Pause, Show again, Mark as sold or rented; Undo puts it back */
	async setListing(id: string, p: { status: HomeStatus }, text: string) {
		const h = myHome(id);
		if (!h) return;
		set({ ask: null, panel: state.panel?.k === "home" ? null : state.panel });
		const to = STATUS_FROM[p.status] as "live" | "paused" | "sold" | "rented";
		if (!(await call(() => client.myHomes.setStatus({ id, version: h.version, to })))) return;
		refresh("my-homes");
		store.say(text, "Undo", async () => {
			store.hush();
			if (await call(() => client.myHomes.undo({ id }))) refresh("my-homes");
		});
	},
	async removeHome(id: string, title: string) {
		const h = myHome(id);
		if (!h) return;
		set({ ask: null, panel: null });
		if (!(await call(() => client.myHomes.remove({ id, version: h.version })))) return;
		refresh("my-homes");
		store.say(`${title} deleted.`);
	},
	/** open the edit form; if an edit already waits for the check, the form starts from that one */
	async editHome(h: DashHome) {
		if (!h.pending) return set({ panel: { k: "edit", home: h }, ask: null });
		try {
			const r = await client.myHomes.get({ id: h.id });
			const c = r.change as Partial<SaveInput> | null;
			if (!c) return set({ panel: { k: "edit", home: h }, ask: null });
			set({
				ask: null,
				panel: {
					k: "edit",
					home: {
						...h,
						title: c.title ?? h.title,
						deal: c.deal ? (c.deal === "rent" ? "Rent" : "Sale") : h.deal,
						type: c.type ? (DASH_TYPE[c.type] ?? h.type) : h.type,
						district: c.district ?? h.district,
						sector: c.sector ?? h.sector,
						price: c.price ?? h.price,
						priceOnRequest: c.priceOnRequest ?? h.priceOnRequest,
						deposit: c.deposit ?? undefined,
						beds: c.beds ?? h.beds,
						baths: c.baths ?? h.baths,
						size: c.size ?? h.size,
						furnished: c.furnished ?? h.furnished,
						garden: c.garden ?? h.garden,
						upi: c.upi ?? h.upi,
						desc: c.description ?? h.desc,
						lat: c.lat ?? h.lat,
						lng: c.lng ?? h.lng,
						photoList: c.photos?.map((p) => ({ publicId: p.publicId, alt: p.alt ?? "" })) ?? h.photoList,
					},
				},
			});
		} catch (e) {
			store.say(problem(e));
		}
	},
	/** a home from the dashboard form; photos are already uploaded */
	async saveHome(input: SaveInput) {
		try {
			const r = await client.myHomes.save(input);
			set({ panel: null });
			refresh("my-homes");
			store.say(
				r.waiting
					? "Sent for checking. The current version stays live until then."
					: "Sent for checking. We reply within 24 hours.",
			);
			return "";
		} catch (e) {
			return problem(e);
		}
	},

	/** stage or note; the screen changes at once and goes back if the server says no */
	setLead(id: string, p: Partial<Pick<Lead, "stage" | "note" | "agent">>) {
		const key = ["enquiries", asOf(state.role)];
		const before = queryClient.getQueryData<ApiLead[]>(key);
		queryClient.setQueryData<ApiLead[]>(key, (xs) =>
			xs?.map((x) =>
				x.id === id
					? {
							...x,
							...(p.stage ? { stage: p.stage.toLowerCase() as ApiLead["stage"] } : {}),
							...(p.note !== undefined ? { note: p.note } : {}),
						}
					: x,
			),
		);
		const send = async () => {
			try {
				await client.enquiries.update({
					id,
					...(p.stage ? { stage: p.stage.toLowerCase() as ApiLead["stage"] } : {}),
					...(p.note !== undefined ? { note: p.note } : {}),
				});
			} catch (e) {
				queryClient.setQueryData(key, before);
				store.say(problem(e));
			}
		};
		if (p.note !== undefined && !p.stage) {
			clearTimeout(noteTimers.get(id));
			noteTimers.set(id, setTimeout(() => void send(), 600));
		} else void send();
		// giving an enquiry to an agent in an agency is assignLead
	},
	moveLead(l: Lead, stage: Stage) {
		const old = l.stage;
		dash.setLead(l.id, { stage });
		store.say(`${l.name} moved to ${stage}.`, "Undo", () => {
			store.hush();
			dash.setLead(l.id, { stage: old });
		});
	},

	/** Confirm, Cancel or Done; Undo puts back a confirm or a cancel */
	async setVisit(id: string, p: Pick<Visit, "status">, text: string) {
		set({ ask: null });
		const run =
			p.status === "Confirmed"
				? () => client.visits.confirm({ id })
				: p.status === "Cancelled"
					? () => client.visits.cancel({ id })
					: () => client.visits.done({ id });
		if (!(await call(run))) return;
		refresh("visits");
		if (p.status === "Done") return store.say(text);
		store.say(text, "Undo", async () => {
			store.hush();
			if (await call(() => client.visits.undo({ id }))) refresh("visits");
		});
	},
	/** a buyer asks for a visit, or either person moves one */
	async bookVisit(b: { id: string; home: string; day: number; time: string }) {
		const startsAt = momentOf(b.day, b.time);
		const ok = await call(() =>
			b.id ? client.visits.move({ id: b.id, startsAt }) : store.requestVisit(b.home, startsAt),
		);
		if (!ok) return false;
		set({ panel: null });
		refresh("visits");
		store.say(b.id ? "Visit moved. We told the other person." : "Sent. We will tell you when they answer.");
		return true;
	},

	/** an agent accepts (returns the conversation with the owner) or declines an owner request */
	async answerRequest(id: string, accept: boolean) {
		try {
			const r = await client.ownerRequests.answer({ id, accept });
			refresh("request-inbox", "talks");
			store.say(accept ? "Accepted. Write to the owner now." : "Declined. The owner can choose another agent.");
			return r.conversationId;
		} catch (e) {
			store.say(problem(e));
			refresh("request-inbox");
			return null;
		}
	},
	/* the agency team: the manager invites by email, sends again, pauses, lets back in, or removes */
	async invite(name: string, email: string) {
		try {
			await client.agency.invite({ name: name.trim(), email: email.trim() });
			set({ panel: null });
			refresh("agency");
			store.say(`Invite sent to ${email.trim()}. The link works for 7 days.`);
			return "";
		} catch (e) {
			return problem(e);
		}
	},
	async teamAction(m: Member, what: "resend" | "remove" | "pause" | "active") {
		set({ ask: null });
		const ok = await call(() =>
			what === "resend"
				? client.agency.resend({ id: m.id })
				: what === "remove"
					? client.agency.remove({ id: m.id })
					: client.agency.setStatus({ id: m.id, status: what === "pause" ? "paused" : "active" }),
		);
		if (!ok) return;
		refresh("agency", "enquiries", "my-homes");
		store.say(
			what === "resend"
				? `A new invite was sent to ${m.email}.`
				: what === "remove"
					? m.status === "Invited"
						? "Invite cancelled."
						: `${m.name} is no longer on the team.`
					: what === "pause"
						? `${m.name} is paused. Give their open enquiries to someone else.`
						: `${m.name} is back on the team.`,
		);
	},
	/** the manager gives an enquiry to an agent, or takes it back */
	async assignLead(l: Lead, agentId: string | null, agentName: string) {
		if (!(await call(() => client.enquiries.assign({ id: l.id, agentId })))) return;
		refresh("enquiries");
		store.say(agentId ? `${l.name} is now with ${agentName}.` : `${l.name} has no agent now.`);
	},
	async setUpAgency(name: string) {
		if (!(await call(() => client.agency.create({ name: name.trim() })))) return false;
		refresh("agency", "me");
		store.say(`${name.trim()} is set up. Invite your agents from Team.`);
		return true;
	},
	toggleSave(l: DashHome) {
		set({ compare: state.compare.filter((x) => x !== l.id) });
		void store.toggleSave(l.id, l.title, () => {});
	},
	setProfile: (p: Partial<Profile>) =>
		set({
			prof: {
				...state.prof,
				[state.role]: { ...state.prof[state.role], ...p },
			},
		}),
	/** fill the settings form from the person, once it opens; agent and agency add their own fields */
	fillProfile(p: Profile, agent?: Partial<Profile>, agency?: Partial<Profile>) {
		set({
			prof: {
				buyer: p,
				owner: p,
				agent: { ...p, ...agent },
				agency: { ...p, ...agency },
			},
		});
	},
	async saveProfile() {
		const role = state.role;
		const p = state.prof[role];
		const ok = await call(async () => {
			// on the agency profile the name is the agency's, not the person's
			await client.me.update({
				...(role === "agency" ? {} : { name: p.name.trim() }),
				phone: p.phone.trim(),
				lang: p.lang === "English" ? "en" : "rw",
			});
			// the agent's public profile: the phone on it is the one buyers see
			if (role === "agent")
				await client.agents.update({
					phone: p.phone.trim(),
					areas: p.areas ?? "",
					langs: p.spoken ?? "",
					about: p.bio ?? "",
				});
			if (role === "agency")
				await client.agency.update({
					name: p.name.trim(),
					tin: p.tin ?? "",
					address: p.address ?? "",
					about: p.bio ?? "",
				});
		});
		if (ok) refresh("agent-mine", "agency", "agents");
		if (ok) {
			refresh("me");
			store.say("Changes saved.");
		}
		return ok;
	},
	/** turn alert emails on or off; the switch moves at once and goes back if the save fails */
	async setAlerts(change: Record<string, boolean>) {
		type Me = Awaited<ReturnType<typeof client.me.get>>;
		const before = queryClient.getQueryData<Me>(["me"]);
		if (before) queryClient.setQueryData<Me>(["me"], { ...before, alerts: { ...before.alerts, ...change } });
		if (!(await call(() => client.me.update({ alerts: change })))) {
			if (before) queryClient.setQueryData(["me"], before);
			return;
		}
		refresh("me");
	},
	readNotes: () => set({ panel: { k: "notes" } }),

	/* promote a home: a waiting payment; staff mark it paid and the home shows first for 7 days */
	async promote(h: DashHome) {
		set({ ask: null });
		let ref = "";
		if (!(await call(async () => {
			ref = (await client.plan.promote({ homeId: h.id })).ref;
		})))
			return;
		refresh("my-homes", "plan");
		store.say(`Asked. Pay Rwf 10,000 with reference ${ref}; it starts when our team sees it.`);
	},
	async cancelPromote(h: DashHome) {
		if (!h.promoteWaiting) return;
		if (!(await call(() => client.plan.cancel({ id: h.promoteWaiting ?? "" })))) return;
		refresh("my-homes", "plan");
		store.say("Promotion taken back.");
	},
	async setPayBy(method: "mtn" | "airtel" | "bank") {
		if (!(await call(() => client.plan.setPayBy({ method })))) return;
		refresh("plan");
	},
};
