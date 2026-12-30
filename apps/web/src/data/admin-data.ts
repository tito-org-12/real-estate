"use client";
/* Admin's data from the API, in the Admin design's shapes. Each call is checked against the staff role
   on the server; a role that may not open a page gets no data for it. */
import { useQuery } from "@tanstack/react-query";
import type { AppRouterClient } from "@my-better-t-app/api/routers/index";
import { client } from "@/utils/orpc";
import type {
	AdminAgent,
	AdminSettings,
	AdminHome,
	AdminUser,
	HomeCheck,
	LogLine,
	OwnerRequest,
	Payment,
	Post,
	Report,
	ReqStatus,
	StaffMember,
	StaffRole,
} from "./admin-types";
import { useMe } from "./dash-data";
import { when } from "./from-api";

type Out<T extends (...a: never[]) => unknown> = Awaited<ReturnType<T>>;
type ListHome = Out<AppRouterClient["staff"]["homes"]["list"]>["items"][number];
type QueueHome = Out<AppRouterClient["staff"]["homes"]["queue"]>[number];
type ApiUser = Out<AppRouterClient["staff"]["users"]["list"]>["items"][number];

export const STAFF_NAME: Record<string, StaffRole> = {
	admin: "Admin",
	checker: "Home checker",
	support: "Support",
	editor: "Editor",
};
export const STAFF_KEY = {
	Admin: "admin",
	"Home checker": "checker",
	Support: "support",
	Editor: "editor",
} as const satisfies Record<StaffRole, string>;
const CHECK: Record<string, HomeCheck> = {
	in_review: "In review",
	live: "Live",
	needs_changes: "Needs changes",
	paused: "Paused",
	hidden: "Hidden",
	sold: "Sold",
	rented: "Rented",
};
const TYPE: Record<string, AdminHome["type"]> = {
	house: "House",
	apartment: "Apartment",
	land: "Land",
	commercial: "Commercial",
};

function homeOf(h: ListHome | QueueHome): AdminHome {
	return {
		id: h.id,
		version: h.version,
		photos: h.photos.map((p) => p.publicId),
		ownerEmail: h.ownerEmail,
		ownerPhone: h.ownerPhone ?? "",
		changeWaiting: "change" in h && !!h.change,
		title: h.title,
		place: `${h.sector}, ${h.district}`,
		type: TYPE[h.type] ?? "House",
		deal: h.deal === "rent" ? "Rent" : "Sale",
		price: h.price,
		by: h.ownerName || h.ownerEmail,
		status: CHECK[h.status] ?? "In review",
		views: 0,
		sent: when(h.createdAt),
		waitingSince: new Date("changeAt" in h && h.changeAt ? h.changeAt : h.updatedAt).getTime(),
		upi: h.upi ?? "",
		checked: h.titleChecked,
		reason: h.reason ?? undefined,
	};
}

const userOf = (u: ApiUser): AdminUser => ({
	id: u.id,
	email: u.email,
	name: u.name || u.email,
	phone: u.phone ?? "",
	kind: u.staffRole ? "Staff" : u.homes > 0 ? "Owner" : "Buyer",
	joined: when(u.createdAt),
	status: u.suspendedAt ? "Suspended" : "Active",
});

/** the signed-in staff member and their role */
export function useStaff() {
	const me = useMe().data ?? null;
	return {
		id: me?.id ?? "",
		name: me?.name || me?.email || "",
		role: me?.staffRole ? (STAFF_NAME[me.staffRole] ?? null) : null,
		pages: me?.adminPages ?? [],
	};
}

/** homes waiting for a check (new ones and edits), then the newest 100 others.
   TODO: page on the server once there are more than 100 homes */
export function useAdminHomes(on = true) {
	const queue = useQuery({
		queryKey: ["staff-queue"],
		enabled: on,
		refetchInterval: 60_000,
		queryFn: () => client.staff.homes.queue(),
	});
	const list = useQuery({
		queryKey: ["staff-homes"],
		enabled: on,
		queryFn: () => client.staff.homes.list({ pageSize: 100 }),
	});
	const waiting = (queue.data ?? []).map(homeOf);
	const ids = new Set(waiting.map((h) => h.id));
	const rest = (list.data?.items ?? []).filter((h) => !ids.has(h.id)).map(homeOf);
	return { homes: [...waiting, ...rest], waiting, total: list.data?.total ?? 0, loading: list.isLoading };
}

/** the newest 50 people. TODO: page on the server once there are more */
export function useAdminUsers(on = true) {
	const q = useQuery({
		queryKey: ["staff-users"],
		enabled: on,
		queryFn: () => client.staff.users.list({}),
	});
	return { users: (q.data?.items ?? []).map(userOf), total: q.data?.total ?? 0 };
}

export function useAdminOverview(on = true) {
	const q = useQuery({
		queryKey: ["staff-overview"],
		enabled: on,
		refetchInterval: 60_000,
		queryFn: () => client.staff.overview(),
	});
	const log: LogLine[] = (q.data?.recent ?? []).map((a) => ({
		text: a.text,
		who: a.actorName || "Imitungo Market",
		time: when(a.createdAt),
	}));
	return { data: q.data, log };
}

type ApiAgent = Out<AppRouterClient["staff"]["agents"]["list"]>[number];
const AGENT_STATUS = { applied: "Applied", approved: "Approved", suspended: "Suspended" } as const;
const agentOf = (a: ApiAgent): AdminAgent => ({
	userId: a.userId,
	slug: a.slug,
	nationalId: a.nationalId ?? "Not asked (Admin settings)",
	hasIdPhoto: a.hasIdPhoto,
	market: a.market,
	reason: a.reason ?? undefined,
	name: a.name,
	email: a.email,
	phone: a.phone,
	agency: a.agencyName,
	areas: a.areas || a.market,
	homes: a.homes,
	status: AGENT_STATUS[a.status],
	since: a.approvedAt ? `Since ${when(a.approvedAt)}` : `Applied ${when(a.createdAt)}`,
	appliedAt: new Date(a.createdAt).getTime(),
});

/** every agent: applications first. TODO: page on the server past 500 */
export function useAdminAgents(on = true) {
	const q = useQuery({
		queryKey: ["staff-agents"],
		enabled: on,
		queryFn: () => client.staff.agents.list({}),
	});
	return { agents: (q.data ?? []).map(agentOf) };
}

type ApiRequest = Out<AppRouterClient["staff"]["requests"]["list"]>[number];
const ASKED: Record<string, string> = {
	waiting: "waiting",
	accepted: "accepted",
	declined: "declined",
	no_reply: "no reply",
	chosen: "chosen",
	not_chosen: "not chosen",
};
const TYPE_W: Record<string, string> = { house: "House", apartment: "Apartment", land: "Land", commercial: "Commercial" };

function requestOf(r: ApiRequest): OwnerRequest {
	const st = (s: string) => r.agents.some((a) => a.status === s);
	const status: ReqStatus =
		r.status === "cancelled"
			? "Cancelled"
			: r.status === "chosen" || st("chosen")
				? "Agent chosen"
				: st("waiting") || st("accepted")
					? "Waiting"
					: st("no_reply")
						? "No reply"
						: "No agent";
	return {
		id: r.id,
		district: r.district,
		asked: r.agents.map((a) => ({ id: a.agentId, name: a.name, status: ASKED[a.status] ?? a.status })),
		ref: r.ref,
		home: `${TYPE_W[r.type] ?? "Home"}, ${r.sector}, ${r.district}`,
		deal: r.deal === "rent" ? "Rent" : "Sale",
		owner: r.ownerName || r.ownerEmail,
		lives: r.livesAbroad ? "Abroad" : "In Rwanda",
		by: r.contactBy === "email" ? "Email" : r.contactBy === "call" ? "Phone call" : "WhatsApp",
		price: r.price ? `Rwf ${r.price.toLocaleString("en-US")}` : "Not sure yet",
		status,
		agents: r.agents.map((a) => `${a.name} (${ASKED[a.status] ?? a.status})`),
		time: when(r.createdAt),
		note: r.note,
	};
}

type ApiReport = Out<AppRouterClient["staff"]["reports"]["list"]>[number];
const REASON: Record<string, string> = {
	different_home: "The photos show a different home",
	money_first: "Someone asked for money before a visit",
	gone: "It is already sold or rented",
	wrong_details: "The price or details are wrong",
	rude: "Rude or threatening",
	spam: "Spam or advertising",
	other: "Something else",
};
const DONE: Record<string, string> = {
	none: "Closed, no action",
	hide_home: "Home hidden",
	suspend_user: "Person suspended",
};
const reportOf = (r: ApiReport): Report => ({
	id: r.id,
	ref: r.ref,
	time: when(r.createdAt),
	level: r.level === "urgent" ? "Urgent" : "Normal",
	subject: r.subject,
	kind: r.homeId || !r.userId ? "home" : "user",
	homeId: r.homeId,
	userId: r.userId,
	reason: REASON[r.reason] ?? r.reason,
	details: r.details,
	by: r.byName || r.byEmail ? `${r.byName || r.byEmail}` : "A visitor",
	others: r.others,
	open: r.state === "open",
	state: r.state === "open" ? "Open" : `${DONE[r.action ?? "none"]}${r.note ? `: ${r.note}` : ""}`,
});

/** reports: open ones (urgent first), or the newest closed ones */
export function useAdminReports(closed: boolean, on = true) {
	const q = useQuery({
		queryKey: ["staff-reports", closed],
		enabled: on,
		refetchInterval: closed ? false : 60_000,
		queryFn: () => client.staff.reports.list({ closed }),
	});
	return { reports: (q.data ?? []).map(reportOf), loading: q.isPending, error: q.error };
}

type ApiSettings = Out<AppRouterClient["staff"]["settings"]["get"]>;
/** the form keeps numbers as typed text */
export const settingsOf = (s: ApiSettings): AdminSettings => ({
	...s,
	homeHours: String(s.homeHours),
	agentHours: String(s.agentHours),
	replyHours: String(s.replyHours),
	maxAgents: String(s.maxAgents),
});
export const settingsFrom = (f: AdminSettings): ApiSettings => ({
	...f,
	homeHours: Number(f.homeHours),
	agentHours: Number(f.agentHours),
	replyHours: Number(f.replyHours),
	maxAgents: Number(f.maxAgents),
});
/** Admin settings; every staff member reads them (Admin shows what is late) */
export function useAdminSettings(on = true) {
	const q = useQuery({
		queryKey: ["staff-settings"],
		enabled: on,
		staleTime: 60_000,
		queryFn: () => client.staff.settings.get(),
	});
	return { ...q, data: q.data ? settingsOf(q.data) : undefined };
}

/** staff, then invites; can: what each role opens (permissions.ts on the server) */
export function useAdminStaff(on = true) {
	const q = useQuery({
		queryKey: ["staff-team"],
		enabled: on,
		queryFn: () => client.staff.team.list(),
	});
	const team: StaffMember[] = [
		...(q.data?.members ?? []).map((m) => ({
			id: m.id,
			name: m.name || m.email,
			email: m.email,
			role: STAFF_NAME[m.role] ?? "Support",
			status: "Active" as const,
			twoStep: m.twoStep,
		})),
		...(q.data?.invites ?? []).map((i) => ({
			id: "",
			name: i.name || i.email,
			email: i.email,
			role: STAFF_NAME[i.role] ?? "Support",
			status: "Invited" as const,
			twoStep: false,
		})),
	];
	const can = Object.fromEntries(
		Object.entries(q.data?.can ?? {}).map(([k, v]) => [STAFF_NAME[k] ?? k, v as readonly string[]]),
	) as Partial<Record<StaffRole, readonly string[]>>;
	return { team, can, loading: q.isPending, error: q.error };
}

type ApiPost = Out<AppRouterClient["staff"]["guides"]["list"]>[number];
const CAT_W = { buying: "Buying", selling: "Selling", renting: "Renting" } as const;
export const CAT_KEY = { Buying: "buying", Selling: "selling", Renting: "renting" } as const;
/** a guide's parts as one text: "## Heading", then its text */
export const bodyOf = (parts: { h: string; t: string }[]) =>
	parts.map((p) => (p.h ? `## ${p.h}\n${p.t}` : p.t)).join("\n\n");
export function partsOf(body: string) {
	const parts: { h: string; t: string }[] = [];
	for (const line of body.split("\n")) {
		const head = /^##\s*(.*)$/.exec(line);
		if (head) parts.push({ h: (head[1] ?? "").trim(), t: "" });
		else {
			if (!parts.length) parts.push({ h: "", t: "" });
			const last = parts[parts.length - 1];
			if (last) last.t = last.t ? `${last.t}\n${line}` : line;
		}
	}
	return parts.map((p) => ({ h: p.h, t: p.t.trim() })).filter((p) => p.h || p.t);
}
const postOf = (g: ApiPost): Post => ({
	id: g.id,
	slug: g.slug,
	title: g.title,
	cat: CAT_W[g.cat],
	excerpt: g.excerpt,
	cover: g.cover,
	to: g.to,
	cta: g.cta,
	body: bodyOf(g.parts),
	by: g.authorName || "Imitungo Market",
	when: g.status === "published" && g.publishedAt ? when(g.publishedAt) : "Not published",
	status: g.status === "published" ? "Published" : "Draft",
});
/** every guide, drafts too, newest change first */
export function useAdminGuides(on = true) {
	const q = useQuery({
		queryKey: ["staff-guides"],
		enabled: on,
		queryFn: () => client.staff.guides.list(),
	});
	return { posts: (q.data ?? []).map(postOf), loading: q.isPending };
}

type ApiPay = Out<AppRouterClient["staff"]["payments"]["list"]>[number];
export const PAY_WORD = { mtn: "MTN MoMo", airtel: "Airtel Money", bank: "Bank transfer" } as const;
const PAY_ST = { waiting: "Waiting", paid: "Paid", failed: "Failed" } as const;
const payOf = (p: ApiPay): Payment => ({
	id: p.id,
	ref: p.ref,
	who: p.name || p.email,
	email: p.email,
	what: p.label,
	amount: p.amount,
	day: when(p.paidAt ?? p.createdAt),
	by: PAY_WORD[p.method],
	method: p.method,
	payerRef: p.payerRef ?? "",
	note: p.note ?? "",
	status: PAY_ST[p.status],
});
/** the newest 300 payments; the search runs on the server */
export function useAdminPayments(text = "", on = true) {
	const q = useQuery({
		queryKey: ["staff-payments", text],
		enabled: on,
		placeholderData: (prev) => prev,
		queryFn: () => client.staff.payments.list({ text }),
	});
	return { pays: (q.data ?? []).map(payOf), loading: q.isPending };
}

/** owner requests: open ones first, oldest first */
export function useAdminRequests(on = true) {
	const q = useQuery({
		queryKey: ["staff-requests"],
		enabled: on,
		refetchInterval: 60_000,
		queryFn: () => client.staff.requests.list(),
	});
	return { reqs: (q.data ?? []).map(requestOf) };
}
