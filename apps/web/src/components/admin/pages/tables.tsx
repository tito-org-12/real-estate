"use client";
/* The Admin tables: homes, agents, owner requests, users, payments, guides and staff.
   Eight rows to a page; the tab, the search word and the page stay in the address. */
import { Plus } from "@phosphor-icons/react";
import { hit, type Row, Table } from "@/components/dash/table";
import {
	STAFF_KEY,
	useAdminAgents,
	useAdminGuides,
	useAdminHomes,
	useAdminPayments,
	useAdminRequests,
	useAdminStaff,
	useAdminUsers,
	useStaff,
} from "@/data/admin-data";
import { admin, up, useAdmin } from "@/data/admin-store";
import type { AdminView, StaffMember, StaffRole } from "@/data/admin-types";
import { photo } from "@/data/format";
import { PAGES } from "@/data/admin-pages";
import { store } from "@/data/store";
import { useParam } from "@/lib/link-state";
import { cellTag, ini, rwf } from "../nav";

const SIZE = 8;
const EMPTY: [string, string] = [
	"Nothing here",
	"Try another filter or search word.",
];
const plain = (l: string, v: string, s?: string) => ({ l, v, s, tag: "" });
const status = (v: string, s?: string) => ({
	l: "Status",
	v,
	s,
	tag: cellTag(v),
});

function useTabQ() {
	const [tab, setTab] = useParam("tab", "All");
	const [q, setQ] = useParam("q");
	return { tab, setTab, q, setQ };
}

function NewButton({ text, go }: { text: string; go: () => void }) {
	return (
		<button type="button" className="k-btn" onClick={go}>
			<Plus className="ic" size={18} />
			{text}
		</button>
	);
}

export function AdminHomes() {
	const t = useTabQ();
	const { homes } = useAdminHomes();
	const rows: Row[] = homes
		.filter(
			(h) =>
				(t.tab === "All" ||
					h.status === t.tab ||
					(t.tab === "In review" && h.changeWaiting) ||
					(t.tab === "Sold" && h.status === "Rented")) &&
				hit(t.q, h.title, h.place, h.by, h.upi),
		)
		.map((h) => ({
			key: h.id,
			open: () => admin.open({ k: "home", id: h.id }),
			pic: h.photos[0] ? photo(h.photos[0], 400) : "",
			a: h.title,
			a2: `${h.place}, ${h.type}`,
			cells: [
				plain("Listed by", h.by, h.sent),
				plain("Price", rwf(h.price) + (h.deal === "Rent" ? " a month" : "")),
				status(h.status, h.changeWaiting ? "Edit waiting for the check" : undefined),
			],
		}));
	return (
		<Table
			{...t}
			title="Homes"
			find="Search homes"
			tabs={["All", "In review", "Live", "Needs changes", "Hidden", "Sold"]}
			cls="a-listings"
			heads={["Home", "Listed by", "Price", "Status", ""]}
			rows={rows}
			empty={EMPTY}
			pageSize={SIZE}
		/>
	);
}

export function AdminAgents() {
	const t = useTabQ();
	const { agents } = useAdminAgents();
	const rows: Row[] = agents
		.filter(
			(a) =>
				(t.tab === "All" || a.status === t.tab) &&
				hit(t.q, a.name, a.agency, a.areas, a.email),
		)
		.map((a) => ({
			key: a.userId,
			open: () => admin.open({ k: "agent", id: a.userId }),
			av: ini(a.name),
			a: a.name,
			a2: a.areas,
			cells: [
				plain("Agency", a.agency),
				plain("Homes", String(a.homes)),
				status(a.status, a.since),
			],
		}));
	return (
		<Table
			{...t}
			title="Agents"
			find="Search agents"
			tabs={["All", "Applied", "Approved", "Suspended"]}
			cls="a-agents"
			heads={["Agent", "Agency", "Homes", "Status", ""]}
			rows={rows}
			empty={EMPTY}
			pageSize={SIZE}
		/>
	);
}

export function AdminOwners() {
	const t = useTabQ();
	const { reqs } = useAdminRequests();
	const rows: Row[] = reqs
		.filter(
			(r) =>
				(t.tab === "All" || r.status === t.tab) &&
				hit(t.q, r.home, r.owner, r.ref),
		)
		.map((r) => ({
			key: r.ref,
			open: () => admin.open({ k: "req", ref: r.ref }),
			a: r.home,
			a2: `${r.owner}, ${r.time}`,
			cells: [
				plain("Expected price", r.price),
				plain("Agents", r.agents.join(", ") || "None yet"),
				status(r.status),
			],
		}));
	return (
		<Table
			{...t}
			title="Owner requests"
			find="Search requests"
			tabs={["All", "No agent", "No reply", "Waiting", "Agent chosen"]}
			cls="a-owners"
			heads={["Home", "Expected price", "Agents", "Status", ""]}
			rows={rows}
			empty={EMPTY}
			pageSize={SIZE}
		/>
	);
}

export function AdminUsers() {
	const t = useTabQ();
	const { users } = useAdminUsers();
	const rows: Row[] = users
		.filter(
			(u) =>
				(t.tab === "All" || u.kind === t.tab || u.status === t.tab) &&
				hit(t.q, u.name, u.phone, u.email),
		)
		.map((u) => ({
			key: u.id,
			av: ini(u.name),
			a: u.name,
			a2: [u.email, u.phone].filter(Boolean).join(", "),
			cells: [
				plain("Account", u.kind),
				plain("Joined", u.joined),
				status(u.status),
			],
			acts: [
				u.status === "Suspended"
					? {
							t: "Let back in",
							go: () => void admin.setUser(u, false),
						}
					: {
							t: "Suspend",
							go: () =>
								admin.confirm({
									t: `Suspend ${u.name}?`,
									d: "They are signed out everywhere, and their live homes are hidden until you let them back in.",
									a: "Suspend",
									why: "Why? (kept in the activity log)",
									yes: (why) => void admin.setUser(u, true, why),
								}),
						},
				// Delete is not offered: no API removes an account yet (messages and the activity log keep it)
			],
		}));
	return (
		<Table
			{...t}
			title="Users"
			find="Search users"
			tabs={["All", "Buyer", "Owner", "Staff", "Suspended"]}
			cls="a-users"
			heads={["Name", "Account", "Joined", "Status", ""]}
			rows={rows}
			empty={EMPTY}
			pageSize={SIZE}
		/>
	);
}

export function AdminPayments() {
	const t = useTabQ();
	const { pays, loading } = useAdminPayments(t.q);
	const rows: Row[] = pays
		.filter((p) => t.tab === "All" || p.status === t.tab)
		.map((p) => ({
			key: p.id,
			a: p.who,
			a2: `${p.ref} · ${p.what}`,
			cells: [
				plain("Amount", rwf(p.amount)),
				plain("Date", p.day),
				plain("Paid with", p.by, p.payerRef || undefined),
				p.status === "Waiting" ? { l: "Status", v: "Waiting", tag: "k-tag line" } : status(p.status, p.note || undefined),
			],
			acts: [
				...(p.status !== "Paid"
					? [
							{
								t: "Mark as paid",
								go: () =>
									admin.confirm({
										t: `Mark ${p.ref} as paid?`,
										d: `${rwf(p.amount)} from ${p.who} by ${p.by}. Check that the money arrived, then type the payer's transaction reference.`,
										a: "Mark as paid",
										why: "Transaction reference",
										whyMin: 3,
										yes: (ref) => void admin.payAction(p, "paid", ref),
									}),
							},
							{ t: "Send reminder", go: () => void admin.payAction(p, "remind") },
						]
					: []),
				...(p.status === "Waiting"
					? [
							{
								t: "Mark as failed",
								bad: true,
								go: () =>
									admin.confirm({
										t: `Mark ${p.ref} as failed?`,
										d: `${p.who} sees this on their Plan page.`,
										a: "Mark as failed",
										bad: true,
										why: "What went wrong?",
										whyMin: 3,
										yes: (note) => void admin.payAction(p, "failed", note),
									}),
							},
						]
					: []),
			],
		}));
	return (
		<Table
			{...t}
			title="Payments"
			cta={<NewButton text="Record a payment" go={() => admin.open({ k: "pay" })} />}
			find="Search payments"
			tabs={["All", "Paid", "Waiting", "Failed"]}
			cls="a-pays"
			heads={["Paid by", "Amount", "Date", "Paid with", "Status", ""]}
			rows={rows}
			empty={loading ? ["Loading…", ""] : EMPTY}
			pageSize={SIZE}
		/>
	);
}

export function AdminGuides() {
	const t = useTabQ();
	const { posts, loading } = useAdminGuides();
	const rows: Row[] = posts
		.filter((p) => (t.tab === "All" || p.status === t.tab) && hit(t.q, p.title, p.cat))
		.map((p) => ({
			key: p.id,
			open: () => admin.open({ k: "post", post: p }),
			a: p.title,
			a2: p.when,
			cells: [plain("Category", p.cat), plain("Written by", p.by), status(p.status)],
			acts: [
				...(p.status === "Published"
					? [{ t: "See it on the website", go: () => window.open(`/guides/${p.slug}`, "_blank", "noopener") }]
					: []),
				{
					t: "Delete",
					bad: true,
					go: () =>
						admin.confirm({
							t: "Delete this guide?",
							d: `${p.title}. ${p.status === "Published" ? "It goes off the website too. " : ""}This cannot be undone.`,
							a: "Delete",
							bad: true,
							yes: () => void admin.removeGuide(p),
						}),
				},
			],
		}));
	return (
		<Table
			{...t}
			title="Guides"
			cta={<NewButton text="New guide" go={() => admin.open({ k: "post", post: null })} />}
			find="Search guides"
			tabs={["All", "Published", "Draft"]}
			cls="a-content"
			heads={["Title", "Category", "Written by", "Status", ""]}
			rows={rows}
			empty={loading ? ["Loading…", ""] : EMPTY}
			pageSize={SIZE}
		/>
	);
}

export function AdminStaff() {
	const t = useTabQ();
	const { team, can, loading } = useAdminStaff();
	const meId = useStaff().id;
	const roles = Object.keys(STAFF_KEY) as StaffRole[];
	const ask = (m: StaffMember, role: StaffRole) =>
		admin.confirm({
			t: `Make ${m.name} ${role.toLowerCase()}?`,
			d: `They can open: ${(can[role] ?? []).map((p) => PAGES[p as AdminView] ?? p).join(", ")}.`,
			a: `Make ${role.toLowerCase()}`,
			yes: () => void admin.setStaffRole(m, role),
		});
	const rows: Row[] = team
		.filter((m) => (t.tab === "All" || m.role === t.tab) && hit(t.q, m.name, m.email))
		.map((m) => ({
			key: m.id || m.email,
			av: ini(m.name),
			a: m.name,
			a2: m.email,
			cells: [
				plain("Role", m.role),
				m.status === "Invited" ? { l: "Status", v: "Invited", tag: "k-tag line" } : status(m.twoStep ? "Active" : "Active, no app"),
			],
			acts:
				m.id === meId
					? []
					: [
							...(m.id
								? roles
										.filter((r) => r !== m.role)
										.map((r) => ({ t: `Make ${r.toLowerCase()}`, go: () => ask(m, r) }))
								: []),
							...(m.twoStep
								? [
										{
											t: "Reset two-step",
											go: () =>
												admin.confirm({
													t: `Reset ${m.name}'s two-step sign-in?`,
													d: "Do this when they lost their phone. They set up the app again at their next visit to Admin.",
													a: "Reset",
													yes: () => void admin.resetTwoStep(m),
												}),
										},
									]
								: []),
							{
								t: m.id ? "Remove" : "Cancel invite",
								bad: true,
								go: () =>
									admin.confirm({
										t: m.id ? `Remove ${m.name}?` : `Cancel the invite for ${m.email}?`,
										d: m.id ? "They will no longer be able to open Admin." : "They will not get a role when they sign in.",
										a: m.id ? "Remove" : "Cancel invite",
										bad: true,
										yes: () => void admin.setStaffRole(m, null),
									}),
							},
						],
		}));
	return (
		<>
			<Table
				{...t}
				title="Staff"
				cta={<NewButton text="Add staff" go={() => admin.open({ k: "add" })} />}
				find="Search staff"
				tabs={["All", ...roles]}
				cls="a-staff"
				heads={["Name", "Role", "Status", ""]}
				rows={rows}
				empty={loading ? ["Loading…", ""] : EMPTY}
				pageSize={SIZE}
			/>
			<section className="kd-sec">
				<h2 className="k-h2">What each role can open</h2>
				<div className="kd-cmp">
					<table>
						<thead>
							<tr>
								<th />
								{roles.map((r) => (
									<th key={r} scope="col">
										{r}
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							{(Object.keys(PAGES) as AdminView[]).map((k) => (
								<tr key={k}>
									<th scope="row">{PAGES[k]}</th>
									{roles.map((r) => (
										<td key={r}>{can[r]?.includes(k) ? "Yes" : ""}</td>
									))}
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</section>
		</>
	);
}
