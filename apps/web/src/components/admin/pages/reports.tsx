"use client";
/* Reports from people about a home or a person: close with no action, hide the home, or suspend the
   person. An action closes every open report on the same home or person. */
import Link from "next/link";
import type { Route } from "next";
import { useAdminReports } from "@/data/admin-data";
import { admin } from "@/data/admin-store";
import type { Report } from "@/data/admin-types";
import { useParam } from "@/lib/link-state";
import { problem } from "@/utils/orpc";

const TABS = ["All", "Urgent", "Closed"];

export function AdminReports() {
	const [tabText, setTab] = useParam("tab", "All");
	const tab = TABS.includes(tabText) ? tabText : "All";
	const closed = tab === "Closed";
	const { reports, loading, error } = useAdminReports(closed);
	const list = tab === "Urgent" ? reports.filter((r) => r.level === "Urgent") : reports;
	const hide = (r: Report) =>
		admin.confirm({
			t: `Hide ${r.subject}?`,
			d: "Buyers will not see it. We email the owner what you write, and close every open report on this home.",
			a: "Hide the home",
			bad: true,
			why: "What is wrong? (the owner reads this)",
			yes: (why) => void admin.closeReport(r, "hide_home", why),
		});
	const suspend = (r: Report) =>
		admin.confirm({
			t: r.kind === "home" ? `Suspend the owner of ${r.subject}?` : `Suspend ${r.subject}?`,
			d: "They are signed out everywhere and cannot write to anyone. Their live homes are hidden.",
			a: "Suspend",
			bad: true,
			why: "Why? (kept in the activity log)",
			yes: (why) => void admin.closeReport(r, "suspend_user", why),
		});
	const dismiss = (r: Report) =>
		admin.confirm({
			t: `Close ${r.ref} with no action?`,
			d: "Only this report closes. Others about the same home or person stay open.",
			a: "Close it",
			why: "What did you find?",
			yes: (why) => void admin.closeReport(r, "none", why),
		});
	return (
		<div>
			<div className="kd-head">
				<div>
					<h1 className="k-h1">Reports</h1>
				</div>
			</div>
			<div className="kd-tools">
				{TABS.map((t) => (
					<button key={t} type="button" className="k-chip" aria-pressed={tab === t} onClick={() => setTab(t)}>
						{t}
					</button>
				))}
			</div>
			{loading ? (
				<p className="k-p">Loading…</p>
			) : error ? (
				<div className="k-empty">
					<h3 className="k-h3">Reports did not load</h3>
					<p className="k-p">{problem(error)}</p>
				</div>
			) : list.length ? (
				<div className="k-box">
					{list.map((r) => (
						<div
							key={r.id}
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
									{r.level === "Urgent" && <span className="k-tag alert">Urgent</span>}
									<span className="k-small">
										{r.ref} · {r.time}
									</span>
								</div>
								<h3 className="k-h3">
									{r.homeId ? (
										<Link className="k-link" href={`/homes/${r.homeId}` as Route} target="_blank">
											{r.subject}
										</Link>
									) : (
										r.subject
									)}
								</h3>
								<p className="k-p" style={{ marginTop: 4 }}>
									{r.reason}
								</p>
								{r.details && (
									<p className="k-p" style={{ marginTop: 4, whiteSpace: "pre-wrap" }}>
										“{r.details}”
									</p>
								)}
								<div className="k-small" style={{ marginTop: 8 }}>
									{r.open
										? `Reported by ${r.by}${r.others ? `, and ${r.others} more ${r.others === 1 ? "report" : "reports"} on this ${r.kind === "home" ? "home" : "person"}` : ""}`
										: r.state}
								</div>
							</div>
							{r.open && (
								<div className="k-row">
									{r.homeId && (
										<button type="button" className="k-btn sec sm" onClick={() => hide(r)}>
											Hide the home
										</button>
									)}
									<button type="button" className="k-btn sec sm" onClick={() => suspend(r)}>
										{r.kind === "home" ? "Suspend the owner" : "Suspend the person"}
									</button>
									<button type="button" className="k-btn quiet sm" onClick={() => dismiss(r)}>
										No action
									</button>
								</div>
							)}
						</div>
					))}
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
