"use client";
/* Reports from people about a home or a person: hide, suspend or dismiss. */
import { admin, up, useAdmin } from "@/data/admin-store";
import type { Report } from "@/data/admin-types";
import { useParam } from "@/lib/link-state";

const TABS = ["All", "Urgent", "Closed"];

export function AdminReports() {
	const [tabText, setTab] = useParam("tab", "All");
	const tab = TABS.includes(tabText) ? tabText : "All";
	const reports = useAdmin((s) => s.reports);
	const homes = useAdmin((s) => s.homes);
	const users = useAdmin((s) => s.users);
	const list = reports.filter((r) =>
		tab === "Closed"
			? r.state !== "Open"
			: r.state === "Open" && (tab !== "Urgent" || r.level === "Urgent"),
	);
	const act = (r: Report) => {
		const home = r.kind === "home";
		admin.confirm({
			t: `${home ? "Hide" : "Suspend"} ${r.subject}?`,
			d: home
				? "Buyers will not see it while the problem is open."
				: "They will not be able to sign in or send messages.",
			a: home ? "Hide the home" : "Suspend",
			bad: true,
			yes: () =>
				admin.act(
					{
						reports: up(reports, "ref", r.ref, {
							state: home ? "Home hidden" : "User suspended",
						}),
						...(home
							? { homes: up(homes, "id", Number(r.id), { status: "Hidden" }) }
							: {
									users: up(users, "name", String(r.id), {
										status: "Suspended",
									}),
								}),
					},
					`${r.subject} ${home ? "was hidden" : "was suspended"}`,
				),
		});
	};
	return (
		<div>
			<div className="kd-head">
				<div>
					<h1 className="k-h1">Reports</h1>
				</div>
			</div>
			<div className="kd-tools">
				{TABS.map((t) => (
					<button
						key={t}
						type="button"
						className="k-chip"
						aria-pressed={tab === t}
						onClick={() => setTab(t)}
					>
						{t}
					</button>
				))}
			</div>
			{list.length ? (
				<div className="k-box">
					{list.map((r) => {
						const open = r.state === "Open";
						return (
							<div
								key={r.ref}
								style={{
									display: "flex",
									flexWrap: "wrap",
									gap: "16px 32px",
									alignItems: "flex-start",
									padding: "var(--pad)",
									borderBottom: "1px solid var(--line)",
								}}
							>
								<div style={{ flex: "1 1 320px", minWidth: 0 }}>
									<div className="k-row" style={{ marginBottom: 8 }}>
										{r.level === "Urgent" && (
											<span className="k-tag alert">Urgent</span>
										)}
										<span className="k-small">{r.time}</span>
									</div>
									<h3 className="k-h3">{r.subject}</h3>
									<p className="k-p" style={{ marginTop: 4 }}>
										{r.reason}
									</p>
									<div className="k-small" style={{ marginTop: 8 }}>
										{open ? `Reported by ${r.by}` : r.state}
									</div>
								</div>
								{open && (
									<div className="k-row">
										<button
											type="button"
											className="k-btn sec sm"
											onClick={() => act(r)}
										>
											{r.kind === "home" ? "Hide the home" : "Suspend the user"}
										</button>
										<button
											type="button"
											className="k-btn quiet sm"
											onClick={() =>
												admin.act(
													{
														reports: up(reports, "ref", r.ref, {
															state: "Dismissed, no problem found",
														}),
													},
													"Report dismissed",
												)
											}
										>
											Dismiss
										</button>
									</div>
								)}
							</div>
						);
					})}
				</div>
			) : (
				<div className="k-empty">
					<h3 className="k-h3">No reports here</h3>
					<p className="k-p">Reports from people show here.</p>
				</div>
			)}
		</div>
	);
}
