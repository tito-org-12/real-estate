"use client";
/* The Admin tables: homes, agents, owner requests, users, payments, guides and staff.
   Eight rows to a page; the tab, the search word and the page stay in the address. */
import { Plus } from "@phosphor-icons/react";
import { hit, type Row, Table } from "@/components/dash/table";
import { admin, up, useAdmin } from "@/data/admin-store";
import type { StaffRole } from "@/data/admin-types";
import { photo } from "@/data/format";
import { CAN, IMG, PAGES } from "@/data/sample/admin";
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
	const homes = useAdmin((s) => s.homes);
	const rows: Row[] = homes
		.filter(
			(h) =>
				(t.tab === "All" || h.status === t.tab) &&
				hit(t.q, h.title, h.place, h.by),
		)
		.map((h) => ({
			key: String(h.id),
			open: () => admin.open({ k: "home", id: h.id }),
			pic: photo(IMG[h.id] ?? "modern"),
			a: h.title,
			a2: `${h.place}, ${h.type}`,
			cells: [
				plain("Listed by", h.by, h.sent),
				plain("Price", rwf(h.price) + (h.deal === "Rent" ? " a month" : "")),
				status(h.status),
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
	const agents = useAdmin((s) => s.agents);
	const rows: Row[] = agents
		.filter(
			(a) =>
				(t.tab === "All" || a.status === t.tab) &&
				hit(t.q, a.name, a.agency, a.areas),
		)
		.map((a) => ({
			key: a.name,
			open: () => admin.open({ k: "agent", name: a.name }),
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
	const reqs = useAdmin((s) => s.reqs);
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
	const users = useAdmin((s) => s.users);
	const staff = useAdmin((s) => s.staff);
	const setUser = (name: string, st: "Active" | "Suspended", text: string) =>
		admin.act({ users: up(users, "name", name, { status: st }) }, text);
	const rows: Row[] = users
		.filter(
			(u) =>
				(t.tab === "All" || u.kind === t.tab || u.status === t.tab) &&
				hit(t.q, u.name, u.phone),
		)
		.map((u) => ({
			key: u.name,
			av: ini(u.name),
			a: u.name,
			a2: u.phone,
			cells: [
				plain("Account", u.kind),
				plain("Joined", u.joined),
				status(u.status),
			],
			acts: [
				u.status === "Suspended"
					? {
							t: "Let back in",
							go: () =>
								setUser(
									u.name,
									"Active",
									`${u.name} can use Imitungo Market again`,
								),
						}
					: {
							t: "Suspend",
							go: () =>
								admin.confirm({
									t: `Suspend ${u.name}?`,
									d: "They will not be able to sign in or send messages.",
									a: "Suspend",
									yes: () =>
										setUser(u.name, "Suspended", `${u.name} was suspended`),
								}),
						},
				...(staff === "Admin"
					? [
							{
								t: "Delete",
								bad: true,
								go: () =>
									admin.confirm({
										t: `Delete ${u.name}?`,
										d: "This removes the account, saved homes and messages.",
										a: "Delete account",
										bad: true,
										yes: () =>
											admin.act(
												{ users: users.filter((x) => x.name !== u.name) },
												`${u.name}'s account was deleted`,
											),
									}),
							},
						]
					: []),
			],
		}));
	return (
		<Table
			{...t}
			title="Users"
			find="Search users"
			tabs={["All", "Buyer", "Owner", "Agency manager", "Suspended"]}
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
	const pays = useAdmin((s) => s.pays);
	const rows: Row[] = pays
		.filter(
			(p) =>
				(t.tab === "All" || p.status === t.tab) &&
				hit(t.q, p.who, p.what, p.ref),
		)
		.map((p) => ({
			key: p.ref,
			a: p.who,
			a2: p.what,
			cells: [
				plain("Amount", rwf(p.amount)),
				plain("Date", p.day),
				plain("Paid with", p.by),
				p.status === "Waiting"
					? { l: "Status", v: "Waiting", tag: "k-tag line" }
					: status(p.status),
			],
			acts:
				p.status === "Waiting"
					? [
							{
								t: "Mark as paid",
								go: () =>
									admin.act(
										{ pays: up(pays, "ref", p.ref, { status: "Paid" }) },
										`Payment from ${p.who} marked as paid`,
									),
							},
						]
					: p.status === "Failed"
						? [
								{
									t: "Send reminder",
									// TODO(integration): send the reminder by SMS or email
									go: () => store.say(`Reminder sent to ${p.who}.`),
								},
							]
						: [],
		}));
	return (
		<Table
			{...t}
			title="Payments"
			find="Search payments"
			tabs={["All", "Paid", "Waiting", "Failed"]}
			cls="a-pays"
			heads={["Paid by", "Amount", "Date", "Paid with", "Status", ""]}
			rows={rows}
			empty={EMPTY}
			pageSize={SIZE}
		/>
	);
}

export function AdminGuides() {
	const t = useTabQ();
	const posts = useAdmin((s) => s.posts);
	const rows: Row[] = posts
		.filter(
			(p) =>
				(t.tab === "All" || p.status === t.tab) && hit(t.q, p.title, p.cat),
		)
		.map((p) => ({
			key: String(p.id),
			open: () => admin.open({ k: "post", post: { ...p } }),
			a: p.title,
			a2: p.when,
			cells: [
				plain("Category", p.cat),
				plain("Written by", p.by),
				status(p.status),
			],
			acts: [
				{
					t: "Delete",
					bad: true,
					go: () =>
						admin.confirm({
							t: "Delete this guide?",
							d: p.title,
							a: "Delete",
							bad: true,
							yes: () =>
								admin.act(
									{ posts: posts.filter((x) => x.id !== p.id) },
									"Guide deleted",
								),
						}),
				},
			],
		}));
	return (
		<Table
			{...t}
			title="Guides"
			cta={
				<NewButton
					text="New guide"
					go={() =>
						admin.open({
							k: "post",
							post: { id: 0, title: "", cat: "Buying", body: "" },
						})
					}
				/>
			}
			find="Search guides"
			tabs={["All", "Published", "Draft"]}
			cls="a-content"
			heads={["Title", "Category", "Written by", "Status", ""]}
			rows={rows}
			empty={EMPTY}
			pageSize={SIZE}
		/>
	);
}

export function AdminStaff() {
	const t = useTabQ();
	const team = useAdmin((s) => s.team);
	const me = useAdmin(
		(s) => s.team.find((x) => x.role === s.staff) ?? s.team[0],
	);
	const roles = Object.keys(CAN) as StaffRole[];
	const rows: Row[] = team
		.filter(
			(m) => (t.tab === "All" || m.role === t.tab) && hit(t.q, m.name, m.email),
		)
		.map((m) => ({
			key: m.email,
			av: ini(m.name),
			a: m.name,
			a2: m.email,
			cells: [plain("Role", m.role), status(m.status)],
			acts:
				m.name === me.name
					? []
					: [
							{
								t: "Remove",
								bad: true,
								go: () =>
									admin.confirm({
										t: `Remove ${m.name}?`,
										d: "They will no longer be able to open Admin.",
										a: "Remove",
										bad: true,
										yes: () =>
											admin.act(
												{ team: team.filter((x) => x.email !== m.email) },
												`${m.name} was removed from staff`,
											),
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
				empty={EMPTY}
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
							{(Object.keys(PAGES) as (keyof typeof PAGES)[]).map((k) => (
								<tr key={k}>
									<th scope="row">{PAGES[k]}</th>
									{roles.map((r) => (
										<td key={r}>{CAN[r].includes(k) ? "Yes" : ""}</td>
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
