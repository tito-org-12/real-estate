"use client";
/* Rules for everyone. Nothing changes until Save changes. */
import { useState } from "react";
import { Tip } from "@/components/im/tip";
import { admin, useAdmin } from "@/data/admin-store";
import type { AdminSettings } from "@/data/admin-types";
import { store } from "@/data/store";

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
	const saved = useAdmin((s) => s.settings);
	const [f, setF] = useState(saved);
	const put = (p: Partial<AdminSettings>) => setF((x) => ({ ...x, ...p }));
	const save = () => {
		const bad = (
			["homeHours", "agentHours", "replyHours", "maxAgents"] as const
		).some((k) => !Number(f[k]));
		if (bad) return store.say("Each number must be 1 or more.");
		// TODO(integration): save the settings on the server; only an admin may change them
		admin.set({ settings: f });
		store.say("Settings saved.");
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
				<button type="button" className="k-btn" onClick={save}>
					Save changes
				</button>
			</div>
		</div>
	);
}
