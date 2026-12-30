"use client";
import { useEffect, useState } from "react";
import { ThemeChoice } from "@/components/im/theme-choice";
import Link from "next/link";
import { useAgentMine, useMe, usePlan } from "@/data/dash-data";
import { dash } from "@/data/dash-store";
import type { Profile, Role } from "@/data/dash-types";
import { when } from "@/data/from-api";
import { problem } from "@/utils/orpc";
import { useMine } from "../mine";

/* each switch, and the email kinds it stops (packages/api/src/mail/alerts.ts). The switches are kept
   on the person, so a topic shown for two roles (Visits) is one setting */
type AlertKey = keyof NonNullable<ReturnType<typeof useMe>["data"]>["alerts"];
const ALERT_NAMES: Record<Role, [string, AlertKey[]][]> = {
	buyer: [
		["New homes that match my searches", ["matches"]],
		["Price drops on saved homes", ["price"]],
		["Messages and visits", ["messages", "visits"]],
	],
	owner: [
		["New enquiries", ["enquiries"]],
		["Visits", ["visits"]],
		["Agent replies", ["agentReplies"]],
	],
	agent: [
		["New enquiries", ["enquiries"]],
		["Owner requests", ["requests"]],
		["Visits", ["visits"]],
	],
	agency: [
		["New enquiries", ["enquiries"]],
		["Homes that need changes", ["changes"]],
		["New team members", ["team"]],
	],
};
/* what Imitungo Market has really checked; the agency's company number is not checked yet */
const EMAIL: [string, string] = ["Email", "Confirmed by code"];

export function Settings() {
	const m = useMine();
	const P = m.s.prof[m.role];
	const [err, setErr] = useState<Partial<Record<keyof Profile, string>>>({});
	const [saving, setSaving] = useState(false);
	const agentQ = useAgentMine(!!m.me.id);
	const agent = agentQ.data ?? null;
	const agency = m.s.agency?.manager ? m.s.agency.agency : null;
	const alerts = useMe().data?.alerts;
	// the form starts from the person, once they and their agent profile have loaded
	// biome-ignore lint/correctness/useExhaustiveDependencies: fill once per person, not on every keystroke
	useEffect(() => {
		if (!m.me.id || agentQ.isPending) return;
		dash.fillProfile(
			{
				name: m.me.name === "You" ? "" : m.me.name,
				phone: m.me.phone,
				email: m.me.email,
				lang: m.me.lang,
			},
			agent ? { phone: agent.phone, areas: agent.areas, spoken: agent.langs, bio: agent.about } : undefined,
			agency
				? { name: agency.name, tin: agency.tin, address: agency.address, bio: agency.about }
				: undefined,
		);
	}, [m.me.id, agentQ.isPending, agency?.id]);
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
	const save = async () => {
		const e: typeof err = {};
		if (!P.name.trim()) e.name = "Enter a name.";
		if (P.phone.replace(/\D/g, "").length < 9)
			e.phone = "Enter a full phone number.";
		setErr(e);
		if (Object.keys(e).length) return;
		setSaving(true);
		await dash.saveProfile();
		setSaving(false);
	};
	const checks: [string, string][] = [
		EMAIL,
		...(agent?.status === "approved" && agent.nationalIdEnd && (m.isAgent || m.isAgency)
			? ([["National ID", `Checked, ends in ${agent.nationalIdEnd}`]] as [string, string][])
			: []),
	];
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
						<div>
							<label>
								<span className="k-label">Email, used to sign in</span>
								<input className="k-input" type="email" value={P.email} readOnly disabled />
							</label>
						</div>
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
						disabled={saving}
						onClick={save}
					>
						{saving ? "Saving..." : "Save changes"}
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
					<p className="k-small" style={{ marginBottom: 16 }}>
						Emails we send you. The bell in your dashboard shows everything either way.
					</p>
					<div className="k-box" style={{ marginBottom: 32 }}>
						{ALERT_NAMES[m.role].map(([k, keys]) => {
							const on = !!alerts && keys.every((a) => alerts[a]);
							return (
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
									aria-checked={on}
									aria-label={k}
									className="k-switch"
									disabled={!alerts}
									onClick={() => void dash.setAlerts(Object.fromEntries(keys.map((a) => [a, !on])))}
								>
									<span />
								</button>
							</div>
							);
						})}
					</div>
					{m.isAgent && agent?.status === "approved" && !m.s.agency && <SetUpAgency start={agent.agencyName} />}
					{m.isAgent && (
						<p className="k-small" style={{ marginBottom: 32 }}>
							Your public profile: <Link className="k-link" href={`/agents/${agent?.slug ?? ""}`}>see it as buyers do</Link>
						</p>
					)}
					{/* not in the design: the light or dark look, kept here as well as in the website footer */}
					<h2 className="k-h2 kd-sech">Look</h2>
					<ThemeChoice />
				</section>
			</div>
		</div>
	);
}

const rwf = (n: number) => `Rwf ${n.toLocaleString("en-US")}`;

const PAY_WORD = { mtn: "MTN MoMo", airtel: "Airtel Money", bank: "Bank transfer" } as const;
const PAY_STATUS = { waiting: "Waiting", paid: "Paid", failed: "Failed" } as const;

export function Plan() {
	const q = usePlan();
	const p = q.data;
	if (q.isPending) return <p className="k-p">Loading…</p>;
	if (!p) return <p className="k-p">{problem(q.error)}</p>;
	const plan = p.plan;
	const use: [string, string][] =
		p.kind === "agency" && plan && "agents" in plan
			? [
					["Agents", `${p.use.agents ?? 0} of ${plan.agents}`],
					["Homes on the website", `${p.use.homes} of ${plan.homes}`],
				]
			: plan && "requests" in plan
				? [
						["Homes on the website", `${p.use.homes} of ${plan.homes}`],
						["Owner requests this month", `${p.use.requests ?? 0} of ${plan.requests}`],
					]
				: [];
	const price =
		plan && "pricePerAgent" in plan
			? `${rwf(plan.pricePerAgent)} a month for each agent`
			: plan && "price" in plan
				? `${rwf(plan.price)} a month`
				: "";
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
							<h2 className="k-h2">{plan?.name ?? "No plan"}</h2>
						</div>
					</div>
					{plan ? (
						<>
							<div className="t-num">{p.billing ? price : "Free during the launch"}</div>
							<p className="t-text" style={{ margin: "8px 0 0" }}>
								{p.billing
									? "Pay each month with MoMo or by bank. Our team records your payment."
									: `Later: ${price}. We tell you a month before.`}
							</p>
							{use.map(([t, v]) => (
								<p key={t} className="t-text" style={{ margin: "8px 0 0" }}>
									{t}: {v}
								</p>
							))}
						</>
					) : (
						<p className="t-text" style={{ margin: "8px 0 0" }}>
							Plans are for agents and agencies. Listing your own home is free.
						</p>
					)}
					<p className="t-text" style={{ margin: "16px 0 0" }}>
						Promote a home: {rwf(p.promote.price)} for {p.promote.days} days, from My homes.
					</p>
				</section>
				<section className="kd-card">
					<h2 className="k-h2" style={{ marginBottom: 16 }}>
						Pay with
					</h2>
					<div style={{ display: "grid", gap: 8 }}>
						{(Object.keys(PAY_WORD) as (keyof typeof PAY_WORD)[]).map((w) => (
							<button
								key={w}
								type="button"
								className="k-chip"
								aria-pressed={(p.payBy ?? "mtn") === w}
								onClick={() => void dash.setPayBy(w)}
							>
								{PAY_WORD[w]}
							</button>
						))}
					</div>
					<p className="k-small" style={{ marginTop: 16 }}>
						Put the payment reference (PAY-…) in your MoMo or bank message, so our team finds it.
					</p>
				</section>
			</div>
			<section className="kd-sec">
				<h2 className="k-h2">Payments</h2>
				{p.payments.length ? (
					<div className="kt t-pay">
						<div className="tr h">
							<div>Payment</div>
							<div>Date</div>
							<div>Paid with</div>
							<div>Amount</div>
						</div>
						{p.payments.map((x) => (
							<div className="tr" key={x.id}>
								<div className="td" style={{ fontWeight: 600 }}>
									{x.label}
									<div className="k-small" style={{ fontWeight: 400 }}>
										{x.ref} · {PAY_STATUS[x.status]}
										{x.status === "failed" && x.note ? `: ${x.note}` : ""}
									</div>
								</div>
								<div className="td" data-l="Date">
									<span>{when(x.paidAt ?? x.createdAt)}</span>
								</div>
								<div className="td" data-l="Paid with">
									<span>{PAY_WORD[x.method]}</span>
								</div>
								<div className="td" data-l="Amount">
									<span>{rwf(x.amount)}</span>
								</div>
							</div>
						))}
					</div>
				) : (
					<p className="k-p">No payments yet.</p>
				)}
			</section>
		</div>
	);
}

/* an approved agent who is in no agency can set one up, and becomes its manager */
function SetUpAgency({ start }: { start: string }) {
	const [name, setName] = useState(start === "Independent" ? "" : start);
	const [busy, setBusy] = useState(false);
	return (
		<>
			<h2 className="k-h2 kd-sech">Your agency</h2>
			<div className="k-box" style={{ marginBottom: 32, padding: "16px var(--pad)" }}>
				<p className="k-p" style={{ marginBottom: 16 }}>
					Set up an agency to invite other agents, see their homes and give them enquiries.
				</p>
				<label>
					<span className="k-label">Agency name</span>
					<input className="k-input" value={name} onChange={(e) => setName(e.target.value)} />
				</label>
				<button
					type="button"
					className="k-btn sec"
					style={{ marginTop: 16 }}
					disabled={busy || name.trim().length < 2}
					onClick={async () => {
						setBusy(true);
						await dash.setUpAgency(name);
						setBusy(false);
					}}
				>
					Set up the agency
				</button>
			</div>
		</>
	);
}
