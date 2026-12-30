"use client";
/* Rules for everyone. Nothing changes until Save changes; only an admin can save (the server checks).
   Each server reads them again within a minute. */
import { useState } from "react";
import { Tip } from "@/components/im/tip";
import { useAdminSettings } from "@/data/admin-data";
import { admin } from "@/data/admin-store";
import type { AdminSettings } from "@/data/admin-types";
import { problem } from "@/utils/orpc";

type Bool = {
	[K in keyof AdminSettings]: AdminSettings[K] extends boolean ? K : never;
}[keyof AdminSettings];
type Num = Exclude<keyof AdminSettings, Bool>;
type Line =
	| { k: Bool; t: string; d?: string; warn?: [string, string, string] }
	| { k: Num; t: string; d?: string; unit: string };

const GROUPS: [string, Line[]][] = [
	[
		"Homes",
		[
			{ k: "homeHours", t: "Time to check a home", unit: "hours" },
			{
				k: "auto",
				t: "Skip checks for trusted agents",
				d: "Homes from agents with 20 approved homes and no open reports go live straight away.",
			},
		],
	],
	[
		"Agents and owners",
		[
			{ k: "needId", t: "Ask agents for an ID" },
			{ k: "agentHours", t: "Time to check an agent", unit: "hours" },
			{ k: "maxAgents", t: "Agents for each owner request", unit: "agents" },
			{
				k: "replyHours",
				t: "Time for agents to reply",
				d: "After this, the request comes back to Imitungo Market.",
				unit: "hours",
			},
		],
	],
	[
		"Plans",
		[
			{
				k: "billing",
				t: "Charge for plans",
				d: "Off during the launch: agents and agencies see their plan as free. Promoting a home is paid either way.",
				warn: [
					"Start charging for plans?",
					"Agents and agencies see the monthly price on their Plan page. Tell them before you turn this on.",
					"Start charging",
				],
			},
		],
	],
	[
		"Website",
		[
			{ k: "twoStep", t: "Two-step sign-in for staff" },
			{
				k: "closed",
				t: "Close the website for repairs",
				d: "Visitors see a short notice. Admin stays open.",
				warn: [
					"Close the website?",
					"Nobody can search or send messages until you open it again.",
					"Close website",
				],
			},
		],
	],
];

export function AdminSettingsPage() {
	const q = useAdminSettings();
	if (q.isPending) return <p className="k-p">Loading…</p>;
	if (!q.data)
		return (
			<div className="k-empty">
				<h3 className="k-h3">Settings did not load</h3>
				<p className="k-p">{problem(q.error)}</p>
			</div>
		);
	// a new copy of the form each time the saved settings change
	return <SettingsForm key={JSON.stringify(q.data)} saved={q.data} />;
}

const LIMITS: Record<Num, [number, number]> = {
	homeHours: [1, 720],
	agentHours: [1, 720],
	replyHours: [1, 720],
	maxAgents: [1, 10],
};

function SettingsForm({ saved }: { saved: AdminSettings }) {
	const [f, setF] = useState(saved);
	const [busy, setBusy] = useState(false);
	const [err, setErr] = useState("");
	const put = (p: Partial<AdminSettings>) => {
		setF((x) => ({ ...x, ...p }));
		setErr("");
	};
	const save = async () => {
		const bad = (Object.keys(LIMITS) as Num[]).find((k) => {
			const n = Number(f[k]);
			const [lo, hi] = LIMITS[k];
			return !Number.isInteger(n) || n < lo || n > hi;
		});
		if (bad) return setErr(`${bad === "maxAgents" ? "Agents" : "Hours"} must be from ${LIMITS[bad][0]} to ${LIMITS[bad][1]}.`);
		setBusy(true);
		await admin.saveSettings(f);
		setBusy(false);
	};
	return (
		<div>
			<div className="kd-head">
				<div>
					<h1 className="k-h1">Settings</h1>
				</div>
			</div>
			<div style={{ maxWidth: 860 }}>
				{GROUPS.map(([head, rows]) => (
					<section key={head} style={{ marginBottom: 32 }}>
						<h2 className="k-h2 kd-sech">{head}</h2>
						<div className="k-box">
							{rows.map((r) => (
								<div
									key={r.k}
									style={{
										display: "flex",
										gap: 24,
										justifyContent: "space-between",
										alignItems: "center",
										padding: "16px var(--pad)",
										borderBottom: "1px solid var(--line)",
									}}
								>
									<div style={{ minWidth: 0 }}>
										<span
											className="t-text"
											style={{
												display: "inline-flex",
												alignItems: "center",
												gap: 8,
											}}
										>
											{r.t}
											{r.d && <Tip text={r.d} inline />}
										</span>
									</div>
									{"unit" in r ? (
										<label className="k-row" style={{ flexWrap: "nowrap" }}>
											<input
												className="k-input"
												style={{ width: 76, textAlign: "right" }}
												inputMode="numeric"
												aria-label={r.t}
												value={f[r.k]}
												onChange={(e) =>
													put({
														[r.k]: e.target.value
															.replace(/\D/g, "")
															.slice(0, 3),
													})
												}
											/>
											<span className="k-small">{r.unit}</span>
										</label>
									) : (
										<button
											type="button"
											role="switch"
											aria-checked={f[r.k]}
											aria-label={r.t}
											className="k-switch"
											onClick={() => {
												const flip = () => {
													put({ [r.k]: !f[r.k] });
													admin.closeAsk();
												};
												if (r.warn && !f[r.k])
													admin.confirm({
														t: r.warn[0],
														d: r.warn[1],
														a: r.warn[2],
														bad: true,
														yes: flip,
													});
												else flip();
											}}
										>
											<span />
										</button>
									)}
								</div>
							))}
						</div>
					</section>
				))}
				{err && (
					<span className="k-err" role="alert" style={{ display: "block", marginBottom: 16 }}>
						{err}
					</span>
				)}
				<button type="button" className="k-btn" disabled={busy} onClick={save}>
					{busy ? "Saving…" : "Save changes"}
				</button>
			</div>
		</div>
	);
}
