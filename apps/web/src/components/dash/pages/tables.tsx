"use client";
import { CaretRight, Plus } from "@phosphor-icons/react";
import { dash } from "@/data/dash-store";
import { type DashHome, type Lead, STAGES } from "@/data/dash-types";
import { photo } from "@/data/format";
import { IMG } from "@/data/sample/dashboard";
import { store } from "@/data/store";
import { useParam } from "@/lib/link-state";
import { ini, priceOf, useMine } from "../mine";
import { hit, type Row, Table } from "../table";

const HOME_TABS: Record<string, (l: DashHome) => boolean> = {
	All: () => true,
	Live: (l) => l.status === "Live",
	"In review": (l) => l.status === "In review",
	"Needs changes": (l) => l.status === "Needs changes",
	Paused: (l) => l.status === "Paused",
	"Sold or rented": (l) => l.status === "Sold" || l.status === "Rented",
};

export function Homes() {
	const m = useMine();
	const [tab, setTab] = useParam("tab", "All");
	const [q, setQ] = useParam("q");
	const test = HOME_TABS[tab] ?? HOME_TABS.All;
	const rows: Row[] = m.listings
		.filter((l) => test(l) && hit(q, l.title, l.sector, l.district, l.agent))
		.map((l) => ({
			key: String(l.id),
			open: () => dash.open({ k: "home", id: l.id }),
			pic: photo(IMG[l.id] ?? "modern"),
			a: l.title,
			a2: `${l.sector}, ${l.district}`,
			cells: [
				{
					l: "Price",
					v: priceOf(l),
					s: l.was ? `Was Rwf ${l.was.toLocaleString("en-US")}` : "",
				},
				...(m.isAgency ? [{ l: "Agent", v: l.agent || "None" }] : []),
				{ l: "Views", v: l.views.toLocaleString("en-US") },
				...(m.isAgency
					? []
					: [
							{
								l: "Enquiries",
								v: String(m.s.leads.filter((x) => x.home === l.id).length),
							},
						]),
				{
					l: "Status",
					v: l.status,
					s: l.pending ? "Your changes are being checked" : "",
				},
			],
		}));
	const filtered = !!q.trim() || tab !== "All";
	return (
		<Table
			title={m.nav.find((n) => n[0] === "listings")?.[1] ?? "Homes"}
			cta={
				<button
					type="button"
					className="k-btn"
					onClick={() => dash.open({ k: "edit", home: { id: 0 } })}
				>
					<Plus className="ic" size={20} />
					Add a home
				</button>
			}
			tabs={Object.keys(HOME_TABS)}
			tab={tab}
			setTab={setTab}
			find="Search homes"
			q={q}
			setQ={setQ}
			cls={m.isAgency ? "t-teamlist" : "t-listings"}
			heads={
				m.isAgency
					? ["Home", "Price", "Agent", "Views", "Status", ""]
					: ["Home", "Price", "Views", "Enquiries", "Status", ""]
			}
			rows={rows}
			empty={
				filtered
					? ["No homes match", "Try another filter or search word."]
					: ["No homes yet", "Add your first home."]
			}
		/>
	);
}

export function Enquiries() {
	const m = useMine();
	const [tab, setTab] = useParam("tab", "All");
	const [q, setQ] = useParam("q");
	const [board, setBoard] = useParam("board");
	const on = board === "true";
	const match = (l: Lead) => hit(q, l.name, l.msg, m.title(l.home), l.agent);
	const rows: Row[] = m.leads
		.filter(
			(l) =>
				(tab === "All" ||
					(tab === "Unassigned" ? !l.agent : l.stage === tab)) &&
				match(l),
		)
		.map((l) => ({
			key: String(l.id),
			open: () => dash.open({ k: "lead", id: l.id }),
			av: ini(l.name),
			a: l.name,
			a2: l.time,
			cells: [
				{ l: "Message", v: l.msg },
				m.isAgency
					? { l: "Agent", v: l.agent || "None yet", s: m.title(l.home) }
					: { l: "Home", v: m.title(l.home) },
				{ l: "Progress", v: l.stage },
			],
		}));
	return (
		<Table
			title="Enquiries"
			tabs={["All", ...(m.isAgency ? ["Unassigned"] : []), ...STAGES]}
			tab={tab}
			setTab={setTab}
			find="Search enquiries"
			q={q}
			setQ={setQ}
			cls="t-leads"
			heads={[
				"Person",
				"Message",
				m.isAgency ? "Agent" : "Home",
				"Progress",
				"",
			]}
			rows={rows}
			empty={["No enquiries here", "Try another filter or search word."]}
			extra={
				// biome-ignore lint/a11y/useSemanticElements: the design's segmented control; a fieldset adds a border and padding the design CSS does not reset
				<div className="k-segs" role="group" aria-label="View">
					<button
						type="button"
						className={`k-seg ${on ? "" : "on"}`}
						onClick={() => setBoard("")}
					>
						List
					</button>
					<button
						type="button"
						className={`k-seg ${on ? "on" : ""}`}
						onClick={() => setBoard("true")}
					>
						Board
					</button>
				</div>
			}
			board={
				on ? (
					<div className="kd-board">
						{STAGES.map((st, i) => {
							const items = m.leads.filter((l) => l.stage === st && match(l));
							const next = STAGES[i + 1];
							return (
								<section key={st} className="kd-col">
									<h3>
										{st}
										<span>{items.length}</span>
									</h3>
									{items.map((l) => (
										// biome-ignore lint/a11y/useKeyWithClickEvents: the name button inside opens it for keyboards
										<article
											key={l.id}
											className="kd-lead"
											onClick={() => dash.open({ k: "lead", id: l.id })}
										>
											<button
												type="button"
												className="kd-name"
												onClick={() => dash.open({ k: "lead", id: l.id })}
											>
												{l.name}
												<CaretRight className="ic" size={18} />
											</button>
											<span>{l.msg}</span>
											<span className="k-small">{m.title(l.home)}</span>
											{next && (
												// biome-ignore lint/a11y/useKeyWithClickEvents: only stops the card click
												// biome-ignore lint/a11y/noStaticElementInteractions: see above
												<div onClick={(e) => e.stopPropagation()}>
													<button
														type="button"
														className="k-btn sec sm"
														onClick={() => dash.moveLead(l, next)}
													>
														<span>Move to {next}</span>
													</button>
												</div>
											)}
										</article>
									))}
								</section>
							);
						})}
					</div>
				) : undefined
			}
		/>
	);
}

export function Team() {
	const m = useMine();
	const [tab, setTab] = useParam("tab", "All");
	const [q, setQ] = useParam("q");
	const team = m.s.team;
	const rows: Row[] = team
		.filter(
			(t) => (tab === "All" || t.status === tab) && hit(q, t.name, t.phone),
		)
		.map((t) => ({
			key: t.name,
			av: ini(t.name),
			a: t.name,
			a2: t.phone,
			cells: [
				{ l: "Role", v: t.role },
				{
					l: "Homes",
					v: String(m.s.listings.filter((l) => l.agent === t.name).length),
				},
				{
					l: "Enquiries",
					v: String(
						m.s.leads.filter((l) => l.agent === t.name && l.stage !== "Closed")
							.length,
					),
				},
				{ l: "Status", v: t.status },
			],
			acts:
				t.name === m.me.name
					? []
					: t.status === "Invited"
						? [
								{
									t: "Send again",
									go: () => store.say(`Invite sent again to ${t.name}.`),
								},
								{
									t: "Cancel invite",
									go: () =>
										dash.act(
											{ team: team.filter((x) => x.name !== t.name) },
											"Invite cancelled.",
										),
								},
							]
						: [
								{
									t: t.role === "Manager" ? "Make agent" : "Make manager",
									go: () =>
										dash.setMember(
											t.name,
											{ role: t.role === "Manager" ? "Agent" : "Manager" },
											`${t.name} is now ${t.role === "Manager" ? "an agent." : "a manager."}`,
										),
								},
								t.status === "Paused"
									? {
											t: "Let back in",
											go: () =>
												dash.setMember(
													t.name,
													{ status: "Active" },
													`${t.name} can use Imitungo Market again.`,
												),
										}
									: {
											t: "Pause access",
											go: () =>
												dash.confirm({
													t: `Pause access for ${t.name}?`,
													d: "They will not be able to sign in. Their homes stay live and open enquiries go back to you to assign.",
													a: "Pause access",
													yes: () =>
														dash.setMember(
															t.name,
															{ status: "Paused" },
															`${t.name} can no longer sign in.`,
															{
																leads: m.s.leads.map((l) =>
																	l.agent === t.name && l.stage !== "Closed"
																		? { ...l, agent: "" }
																		: l,
																),
															},
														),
												}),
										},
							],
		}));
	return (
		<Table
			title="Team"
			cta={
				<button
					type="button"
					className="k-btn"
					onClick={() => dash.open({ k: "invite" })}
				>
					<Plus className="ic" size={20} />
					Invite an agent
				</button>
			}
			tabs={["All", "Active", "Invited", "Paused"]}
			tab={tab}
			setTab={setTab}
			find="Search team"
			q={q}
			setQ={setQ}
			cls="t-team"
			heads={["Name", "Role", "Homes", "Enquiries", "Status", ""]}
			rows={rows}
			empty={["Nobody here", "Try another filter or search word."]}
		/>
	);
}
