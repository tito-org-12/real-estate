"use client";
/* The Admin pages, their addresses and icons, the menu counts and To do. */
import {
	Briefcase,
	CreditCard,
	FileText,
	Flag,
	Gear,
	Handshake,
	House,
	HouseLine,
	type Icon,
	ShieldCheck,
	Users,
} from "@phosphor-icons/react";
import type { Route } from "next";
import {
	useAdminAgents,
	useAdminGuides,
	useAdminHomes,
	useAdminReports,
	useAdminRequests,
	useAdminSettings,
	useStaff,
} from "@/data/admin-data";
import { useAdmin } from "@/data/admin-store";
import type { AdminView } from "@/data/admin-types";
import { PAGES } from "@/data/admin-pages";

export const HREF: Record<AdminView, Route> = {
	home: "/admin",
	listings: "/admin/homes",
	agents: "/admin/agents",
	owners: "/admin/owner-requests",
	users: "/admin/users",
	reports: "/admin/reports",
	payments: "/admin/payments",
	content: "/admin/guides",
	staff: "/admin/staff",
	settings: "/admin/settings",
};

export const ICON: Record<AdminView, Icon> = {
	home: House,
	listings: HouseLine,
	agents: Briefcase,
	owners: Handshake,
	users: Users,
	reports: Flag,
	payments: CreditCard,
	content: FileText,
	staff: ShieldCheck,
	settings: Gear,
};

export const viewOf = (path: string): AdminView =>
	(Object.entries(HREF).find(([, h]) => h === path)?.[0] as AdminView) ??
	"home";

/* a badge only marks something that needs attention; every other status is plain text */
const TAG: Record<string, string> = {
	"In review": "line",
	Applied: "line",
	"No agent": "line",
	"No reply": "alert",
	Suspended: "alert",
	Failed: "alert",
};
export const tagOf = (s: string) => (TAG[s] ? `k-tag ${TAG[s]}` : "k-plain");
/** the class for a table cell: a badge, or "" for plain text */
export const cellTag = (s: string) => (TAG[s] ? `k-tag ${TAG[s]}` : "");

export const rwf = (n: number) => `Rwf ${n.toLocaleString("en-US")}`;
export const ini = (n: string) =>
	n
		.split(" ")
		.map((x) => x[0])
		.slice(0, 2)
		.join("");
export const pl = (n: number, a: string, b: string) =>
	`${n} ${n === 1 ? a : b}`;

export type Todo = { t: string; d: string; href: Route };

/** the menu of this staff role, with counts, and the To do list */
export function useAdminNav() {
	const staff = useAdmin((s) => s.staff);
	// the pages this role may open, from the server (packages/api/src/permissions.ts)
	const can = useStaff().pages as AdminView[];
	const { waiting } = useAdminHomes(can.includes("listings"));
	const { agents } = useAdminAgents(can.includes("agents"));
	const { reqs } = useAdminRequests(can.includes("owners"));
	const { reports: open } = useAdminReports(false, can.includes("reports"));
	const { posts } = useAdminGuides(can.includes("content"));
	const toCheck = waiting;
	const applied = agents.filter((a) => a.status === "Applied");
	// waiting longer than the targets in Admin settings
	const rules = useAdminSettings(can.length > 0).data;
	const hours = (t: number) => (Date.now() - t) / 3600e3;
	const lateHomes = rules ? toCheck.filter((h) => hours(h.waitingSince) > Number(rules.homeHours)).length : 0;
	const lateAgents = rules ? applied.filter((a) => hours(a.appliedAt) > Number(rules.agentHours)).length : 0;
	const late = (n: number) => (n ? `${n} waiting longer than the target. ` : "");
	const noAgent = reqs.filter((r) =>
		["No agent", "No reply"].includes(r.status),
	);
	const drafts = posts.filter((p) => p.status === "Draft");
	const counts: Partial<Record<AdminView, number>> = {
		listings: toCheck.length,
		agents: applied.length,
		owners: noAgent.length,
		reports: open.length,
	};
	const nav = can.map((v) => ({
		v,
		label: PAGES[v],
		short: v === "owners" ? "Owners" : PAGES[v],
		Icon: ICON[v],
		count: counts[v] ?? 0,
	}));
	const todo: Todo[] = [];
	const add = (v: AdminView, n: number, t: string, d: string) => {
		if (n && can.includes(v)) todo.push({ t, d, href: HREF[v] });
	};
	add(
		"listings",
		toCheck.length,
		`${pl(toCheck.length, "home", "homes")} to check`,
		`${late(lateHomes)}Oldest first: ${toCheck
			.slice(0, 5)
			.map((h) => h.title)
			.join(", ")}`,
	);
	add(
		"reports",
		open.length,
		`${pl(open.length, "report", "reports")} to answer`,
		`${open.filter((r) => r.level === "Urgent").length} urgent`,
	);
	add(
		"owners",
		noAgent.length,
		`${pl(noAgent.length, "owner needs", "owners need")} an agent`,
		noAgent.map((r) => r.owner).join(", "),
	);
	add(
		"agents",
		applied.length,
		`${pl(applied.length, "agent", "agents")} waiting for approval`,
		`${late(lateAgents)}${applied.map((a) => a.name).join(", ")}`,
	);
	add(
		"content",
		drafts.length,
		`${pl(drafts.length, "guide", "guides")} not published`,
		drafts.map((p) => p.title).join(", "),
	);
	return { staff, can, nav, todo };
}
