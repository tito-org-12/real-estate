"use client";
/* What Admin keeps while staff use it: the open panel and question. Everything it shows comes from the
   API (admin-data.ts), and every action calls it; the server checks the staff role each time. */
import { useSyncExternalStore } from "react";
import { client, problem, queryClient } from "@/utils/orpc";
import type {
	AdminAgent,
	AdminHome,
	AdminSettings,
	AdminUser,
	OwnerRequest,
	Payment,
	Post,
	Report,
	StaffMember,
	StaffRole,
} from "./admin-types";
import { CAT_KEY, partsOf, STAFF_KEY, settingsFrom } from "./admin-data";
import { store } from "./store";

/** the one panel open at a time */
export type AdminPanel =
	| { k: "home"; id: string }
	| { k: "agent"; id: string }
	| { k: "req"; ref: string }
	/** a guide to edit, or null for a new one */
	| { k: "post"; post: Post | null }
	| { k: "add" }
	| { k: "pay" }
	| { k: "help" }
	| null;

export type AdminAsk = {
	t: string;
	d: string;
	a: string;
	bad?: boolean;
	/** ask staff to write why (at least 5 letters); the words go to the person, and to the log */
	why?: string;
	/** the fewest letters the box takes; 5 when not given */
	whyMin?: number;
	yes: (why: string) => void;
} | null;

type State = {
	/** the signed-in staff member's role and name, from the session (AdminShell sets them) */
	staff: StaffRole;
	meName: string;
	panel: AdminPanel;
	ask: AdminAsk;
};

const START: State = {
	staff: "Support",
	meName: "",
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

const refresh = (...keys: string[]) => {
	for (const k of keys) void queryClient.invalidateQueries({ queryKey: [k] });
};
/** run a staff call; a refusal (someone else changed it first, or the role may not) shows the server's words */
async function call(fn: () => Promise<unknown>) {
	try {
		await fn();
		return true;
	} catch (e) {
		store.say(problem(e));
		refresh("staff-queue", "staff-homes");
		return false;
	}
}
/** replace the rows whose key matches */
export const up = <T, K extends keyof T>(
	xs: T[],
	key: K,
	id: T[K],
	p: Partial<T>,
) => xs.map((x) => (x[key] === id ? { ...x, ...p } : x));

export const admin = {
	get: () => state,
	me: () => ({ name: state.meName, role: state.staff }),
	/** the signed-in staff member, from the session */
	setStaff(staff: StaffRole, meName: string) {
		if (staff !== state.staff || meName !== state.meName) set({ staff, meName });
	},
	open: (panel: AdminPanel) => set({ panel, ask: null }),
	close: () => set({ panel: null, ask: null }),
	confirm: (ask: AdminAsk) => set({ ask }),
	closeAsk: () => set({ ask: null }),
	set: (p: Partial<State>) => set(p),
	/* homes: each action names the version staff saw; Undo calls the server's undo */
	async homeAction(h: AdminHome, run: () => Promise<unknown>, text: string, undo = true) {
		set({ panel: null, ask: null });
		if (!(await call(run))) return;
		refresh("staff-queue", "staff-homes", "staff-overview", "homes");
		if (!undo) return store.say(`${h.title} ${text}.`);
		store.say(`${h.title} ${text}.`, "Undo", async () => {
			store.hush();
			if (await call(() => client.staff.homes.undo({ id: h.id })))
				refresh("staff-queue", "staff-homes", "staff-overview", "homes");
		});
	},
	approve: (h: AdminHome) =>
		admin.homeAction(h, () => client.staff.homes.approve({ id: h.id, version: h.version }), "is now live"),
	sendBack: (h: AdminHome, reason: string) =>
		admin.homeAction(
			h,
			() => client.staff.homes.sendBack({ id: h.id, version: h.version, reason }),
			`was sent back to ${h.by}`,
		),
	/** reason: why it is hidden, which the owner reads; not needed to show it again */
	setVisible: (h: AdminHome, visible: boolean, reason = "") =>
		admin.homeAction(
			h,
			() =>
				client.staff.homes.setVisible({
					id: h.id,
					version: h.version,
					visible,
					...(visible ? {} : { reason }),
				}),
			visible ? "is live again" : "was hidden",
		),
	async setTitleChecked(h: AdminHome, checked: boolean) {
		if (await call(() => client.staff.homes.setTitleChecked({ id: h.id, version: h.version, checked })))
			refresh("staff-queue", "staff-homes");
	},
	/* people: suspending signs them out everywhere and hides their live homes */
	async setUser(u: AdminUser, suspended: boolean, reason = "") {
		set({ ask: null });
		const ok = await call(() =>
			suspended
				? client.staff.users.suspend({ id: u.id, reason })
				: client.staff.users.restore({ id: u.id }),
		);
		if (!ok) return;
		refresh("staff-users", "staff-homes", "staff-overview");
		store.say(suspended ? `${u.name} was suspended.` : `${u.name} can use Imitungo Market again.`);
	},

	/* staff: add by email (a role at once, or at the first sign-in), change a role, remove */
	async inviteStaff(name: string, email: string, role: StaffRole) {
		let added = false;
		const ok = await call(async () => {
			added = (await client.staff.team.invite({ name, email, role: STAFF_KEY[role] })).added;
		});
		if (!ok) return false;
		set({ panel: null });
		refresh("staff-team");
		store.say(added ? `${name || email} is now ${role.toLowerCase()}.` : `${name || email} gets the role when they first sign in. We emailed them.`);
		return true;
	},
	async setStaffRole(m: StaffMember, role: StaffRole | null) {
		set({ ask: null });
		if (!m.id) {
			if (role) return;
			if (!(await call(() => client.staff.team.cancelInvite({ email: m.email })))) return;
			refresh("staff-team");
			return store.say(`Invite for ${m.email} cancelled.`);
		}
		if (!(await call(() => client.staff.team.setRole({ id: m.id, role: role ? STAFF_KEY[role] : null })))) return;
		refresh("staff-team");
		store.say(role ? `${m.name} is now ${role.toLowerCase()}.` : `${m.name} was removed from staff.`);
	},
	async resetTwoStep(m: StaffMember) {
		set({ ask: null });
		if (!(await call(() => client.staff.team.resetTwoStep({ id: m.id })))) return;
		refresh("staff-team");
		store.say(`${m.name} sets up their app again at their next visit to Admin.`);
	},

	/* guides: save a draft or changes; publish or take off the website; delete */
	async saveGuide(p: Post, publish?: boolean) {
		let saved: { id: string } | undefined;
		const ok = await call(async () => {
			saved = await client.staff.guides.save({
				...(p.id ? { id: p.id } : {}),
				title: p.title.trim(),
				cat: CAT_KEY[p.cat],
				excerpt: p.excerpt.trim(),
				cover: p.cover,
				to: p.to,
				cta: p.cta.trim() || "Search homes",
				parts: partsOf(p.body),
			});
		});
		if (!ok || !saved) return false;
		const id = saved.id;
		if (publish !== undefined && publish !== (p.status === "Published"))
			if (!(await call(() => client.staff.guides.setPublished({ id, published: publish })))) {
				refresh("staff-guides");
				return false;
			}
		set({ panel: null });
		refresh("staff-guides", "guides", "guide");
		store.say(publish === true ? "Guide published. It shows on the website within 5 minutes." : publish === false ? "Guide taken off the website." : "Guide saved.");
		return true;
	},
	async removeGuide(p: Post) {
		set({ ask: null });
		if (!(await call(() => client.staff.guides.remove({ id: p.id })))) return;
		refresh("staff-guides", "guides", "guide");
		store.say(`${p.title} deleted.`);
	},

	/* payments: staff record what came in; a paid promotion starts at once */
	async payAction(p: Payment, what: "paid" | "failed" | "remind", words = "") {
		set({ ask: null });
		const ok = await call(() =>
			what === "paid"
				? client.staff.payments.markPaid({ id: p.id, payerRef: words })
				: what === "failed"
					? client.staff.payments.markFailed({ id: p.id, note: words })
					: client.staff.payments.remind({ id: p.id }),
		);
		if (!ok) return;
		refresh("staff-payments");
		store.say(
			what === "paid"
				? `${p.ref} marked paid.${p.what.startsWith("Promote") ? " The home shows first for 7 days." : ""}`
				: what === "failed"
					? `${p.ref} marked failed.`
					: `Reminder emailed to ${p.who}.`,
		);
	},
	async recordPayment(f: { email: string; label: string; amount: number; method: Payment["method"]; payerRef: string }) {
		let ref = "";
		if (!(await call(async () => {
			ref = (await client.staff.payments.record(f)).ref;
		})))
			return false;
		set({ panel: null });
		refresh("staff-payments");
		store.say(`${ref} recorded.`);
		return true;
	},

	async saveSettings(f: AdminSettings) {
		if (!(await call(() => client.staff.settings.save(settingsFrom(f))))) return;
		refresh("staff-settings", "site-status", "two-step");
		store.say("Settings saved. Every server uses them within a minute.");
	},

	/* reports: close with no action, hide the home, or suspend the person; why is what staff wrote */
	async closeReport(r: Report, action: "none" | "hide_home" | "suspend_user", why: string) {
		set({ ask: null });
		if (!(await call(() => client.staff.reports.close({ id: r.id, action, note: why })))) return;
		refresh("staff-reports", "staff-homes", "staff-users", "staff-overview");
		store.say(
			action === "hide_home"
				? `${r.subject} was hidden.`
				: action === "suspend_user"
					? `${r.kind === "home" ? "The owner of " : ""}${r.subject} was suspended.`
					: `${r.ref} closed.`,
		);
	},

	/* agents: approve after the checks, turn down, pause (hides their homes), let back in */
	async agentAction(
		a: AdminAgent,
		what: "approve" | "reject" | "suspend" | "restore",
		reason = "",
	) {
		set({ panel: null, ask: null });
		const ok = await call(() =>
			what === "approve"
				? client.staff.agents.approve({ id: a.userId })
				: what === "reject"
					? client.staff.agents.reject({ id: a.userId, reason })
					: what === "suspend"
						? client.staff.agents.suspend({ id: a.userId, reason })
						: client.staff.agents.restore({ id: a.userId }),
		);
		if (!ok) return;
		refresh("staff-agents", "staff-homes", "staff-overview", "agents");
		store.say(
			what === "approve"
				? `${a.name} is approved. We emailed them.`
				: what === "reject"
					? `${a.name}'s application was turned down. We emailed them.`
					: what === "suspend"
						? `${a.name} is paused and their homes are hidden.`
						: `${a.name} is back, with their homes.`,
		);
	},
	/** staff ask more agents for an owner request; the time to answer starts again */
	async askMoreAgents(r: OwnerRequest, agentIds: string[], names: string) {
		set({ panel: null });
		if (!(await call(() => client.staff.requests.addAgents({ id: r.id, agentIds })))) return;
		refresh("staff-requests");
		store.say(`${r.ref} was sent to ${names}.`);
	},
	/** the ID photo opens in a new tab through a link that works for 10 minutes */
	async openIdPhoto(a: AdminAgent) {
		// opened before the call, so the browser does not block it as a pop-up; the new tab gets no
		// handle back to Admin
		const tab = window.open("", "_blank");
		if (tab) tab.opener = null;
		try {
			const r = await client.staff.agents.idPhoto({ id: a.userId });
			if (tab) tab.location.href = r.url;
			else store.say("Allow pop-ups for this site to open the ID photo.");
		} catch (e) {
			tab?.close();
			store.say(problem(e));
		}
	},

};
