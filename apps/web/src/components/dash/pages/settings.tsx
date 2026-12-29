"use client";
import { useState } from "react";
import { ThemeChoice } from "@/components/im/theme-choice";
import { dash } from "@/data/dash-store";
import type { Profile } from "@/data/dash-types";
import { store } from "@/data/store";
import { useMine } from "../mine";

const ALERT_NAMES = {
	buyer: [
		"New homes that match my searches",
		"Price drops on saved homes",
		"Messages and visits",
	],
	owner: ["New enquiries", "Visits", "Agent replies"],
	agent: ["New enquiries", "Owner requests", "Visits"],
	agency: [
		"Enquiries without an agent",
		"Homes that need changes",
		"New team members",
	],
};
const CHECKS = {
	buyer: [],
	owner: [
		["Phone number", "Confirmed by code"],
		["ID document", "Checked on 20 August 2026"],
	],
	agent: [
		["National ID", "Checked on 14 May 2026"],
		["Agency", "Confirmed by Ridge & Co. Properties"],
	],
	agency: [
		["Company registration", "Checked on 2 May 2026"],
		["Manager ID", "Jean Bosco Habimana"],
	],
};

export function Settings() {
	const m = useMine();
	const P = m.s.prof[m.role];
	const [err, setErr] = useState<Partial<Record<keyof Profile, string>>>({});
	const put = (k: keyof Profile, v: string) => {
		dash.setProfile({ [k]: v });
		setErr((x) => ({ ...x, [k]: "" }));
	};
	const field = (
		k: keyof Profile,
		label: string,
		o: { type?: string; area?: boolean; wide?: boolean } = {},
	) => (
		<div key={k} className={o.area || o.wide ? "k-wide" : undefined}>
			{o.area ? (
				<label>
					<span className="k-label">{label}</span>
					<textarea
						className="k-input"
						rows={4}
						value={P[k] ?? ""}
						onChange={(e) => put(k, e.target.value)}
					/>
				</label>
			) : (
				<label>
					<span className="k-label">{label}</span>
					<input
						className="k-input"
						type={o.type ?? "text"}
						value={P[k] ?? ""}
						aria-invalid={!!err[k] || undefined}
						onChange={(e) => put(k, e.target.value)}
					/>
				</label>
			)}
			{err[k] && (
				<span className="k-err" role="alert">
					{err[k]}
				</span>
			)}
		</div>
	);
	const save = () => {
		const e: typeof err = {};
		if (!P.name.trim()) e.name = "Enter a name.";
		if (P.phone.replace(/\D/g, "").length < 9)
			e.phone = "Enter a full phone number.";
		if (P.email && !/^\S+@\S+\.\S+$/.test(P.email))
			e.email = "Enter a valid email address.";
		setErr(e);
		if (!Object.keys(e).length) store.say("Changes saved.");
	};
	const checks = CHECKS[m.role];
	return (
		<div>
			<div className="kd-head">
				<div>
					<h1 className="k-h1">
						{m.nav.find((n) => n[0] === "settings")?.[1]}
					</h1>
				</div>
			</div>
			<div className="kd-two">
				<section className="kd-card">
					<h2 className="k-h2" style={{ marginBottom: 16 }}>
						Details
					</h2>
					<div className="k-grid2">
						{field("name", m.isAgency ? "Agency name" : "Full name")}
						{field("phone", "Phone or WhatsApp", { type: "tel" })}
						{field("email", "Email", { type: "email" })}
						{m.isAgent && field("areas", "Districts you work in")}
						{m.isAgent && field("spoken", "Languages you speak")}
						{m.isAgency && field("tin", "Company number (TIN)")}
						{m.isAgency && field("address", "Office address", { wide: true })}
						{(m.isAgent || m.isAgency) &&
							field("bio", m.isAgency ? "About the agency" : "About you", {
								area: true,
							})}
						<div>
							<label>
								<span className="k-label">
									Language for messages from Imitungo Market
								</span>
								<select
									className="k-input"
									value={P.lang}
									onChange={(e) => put("lang", e.target.value)}
								>
									<option>Kinyarwanda</option>
									<option>English</option>
								</select>
							</label>
						</div>
					</div>
					<button
						type="button"
						className="k-btn"
						style={{ marginTop: 24 }}
						onClick={save}
					>
						Save changes
					</button>
				</section>
				<section>
					{checks.length > 0 && (
						<>
							<h2 className="k-h2 kd-sech">Checks</h2>
							<div className="k-box" style={{ marginBottom: 32 }}>
								{checks.map(([k, d]) => (
									<div className="kd-kv" key={k}>
										<span>{k}</span>
										<span>{d}</span>
									</div>
								))}
							</div>
						</>
					)}
					<h2 className="k-h2 kd-sech">Alerts</h2>
					<div className="k-box" style={{ marginBottom: 32 }}>
						{ALERT_NAMES[m.role].map((k, i) => (
							<div
								key={k}
								style={{
									display: "flex",
									gap: 16,
									justifyContent: "space-between",
									alignItems: "center",
									padding: "16px var(--pad)",
									borderBottom: "1px solid var(--line)",
								}}
							>
								<span className="t-text">{k}</span>
								<button
									type="button"
									role="switch"
									aria-checked={m.s.alerts[m.role][i]}
									aria-label={k}
									className="k-switch"
									onClick={() => dash.toggleAlert(i)}
								>
									<span />
								</button>
							</div>
						))}
					</div>
					{/* not in the design: the light or dark look, kept here as well as in the website footer */}
					<h2 className="k-h2 kd-sech">Look</h2>
					<ThemeChoice />
				</section>
			</div>
		</div>
	);
}

const rwf = (n: number) => `Rwf ${n.toLocaleString("en-US")}`;

export function Plan() {
	const m = useMine();
	const agents = m.s.team.filter(
		(t) => t.role === "Agent" && t.status === "Active",
	).length;
	const name = m.isAgency ? "Agency plan" : "Agent plan";
	const use = m.isAgency
		? [
				["Agents", `${agents} of 10`],
				["Homes on the website", `${m.live.length} of 100`],
			]
		: [
				["Homes on the website", `${m.live.length} of 20`],
				["Owner requests this month", `${m.inbox.length} of 10`],
			];
	const plan = m.isAgency ? 60000 : 20000;
	const rows: [string, string, number][] = [
		["1 September 2026", name, plan],
		["18 August 2026", "Promoted Hillside Villa, 7 days", 10000],
		["1 August 2026", name, plan],
	];
	return (
		<div>
			<div className="kd-head">
				<div>
					<h1 className="k-h1">Plan and payments</h1>
				</div>
			</div>
			<div className="kd-two">
				<section className="kd-card">
					<div className="kd-sech">
						<div>
							<h2 className="k-h2">{name}</h2>
						</div>
					</div>
					<div className="t-num">
						{m.isAgency
							? `${rwf(agents * 20000)} a month`
							: "Rwf 20,000 a month"}
					</div>
					<p className="t-text" style={{ margin: "8px 0 0" }}>
						Next payment on 1 October
					</p>
					{use.map(([t, v]) => (
						<p key={t} className="t-text" style={{ margin: "8px 0 0" }}>
							{t}: {v}
						</p>
					))}
				</section>
				<section className="kd-card">
					<h2 className="k-h2" style={{ marginBottom: 16 }}>
						Pay with
					</h2>
					<div style={{ display: "grid", gap: 8 }}>
						{["MTN MoMo", "Airtel Money", "Bank transfer"].map((w) => (
							<button
								key={w}
								type="button"
								className="k-chip"
								aria-pressed={m.s.payBy === w}
								onClick={() => dash.set({ payBy: w })}
							>
								{w}
							</button>
						))}
					</div>
				</section>
			</div>
			<section className="kd-sec">
				<h2 className="k-h2">Payments</h2>
				<div className="kt t-pay">
					<div className="tr h">
						<div>Payment</div>
						<div>Date</div>
						<div>Paid with</div>
						<div>Amount</div>
					</div>
					{rows.map(([d, t, a]) => (
						<div className="tr" key={`${d}-${t}`}>
							<div className="td" style={{ fontWeight: 600 }}>
								{t}
							</div>
							<div className="td" data-l="Date">
								<span>{d}</span>
							</div>
							<div className="td" data-l="Paid with">
								<span>MTN MoMo</span>
							</div>
							<div className="td" data-l="Amount">
								<span>{rwf(a)}</span>
							</div>
						</div>
					))}
				</div>
			</section>
		</div>
	);
}
