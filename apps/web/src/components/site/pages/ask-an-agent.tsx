"use client";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Tip } from "@/components/im/tip";
import { useMe } from "@/data/dash-data";
import { agentsWord, initials } from "@/data/format";
import { useAgents, useOwnerRequest, useSite } from "@/data/hooks";
import { KIGALI } from "@/data/places";
import { store } from "@/data/store";
import type { Agent, OwnerForm } from "@/data/types";
import { problem } from "@/utils/orpc";
import { NeedUser } from "./need-user";
import { useParam } from "@/lib/link-state";
import { useKept } from "@/lib/use-kept";
import { DistrictOptions } from "../district-select";

const START: OwnerForm = {
	purpose: "Sell it",
	type: "House",
	district: "",
	sector: "",
	beds: "",
	size: "",
	price: "",
	upi: "",
	note: "",
	name: "",
	phone: "",
	email: "",
	contact: "WhatsApp",
	place: "In Rwanda",
	agents: [],
	consent: false,
};
const GRID: React.CSSProperties = {
	display: "grid",
	gridTemplateColumns: "repeat(auto-fit,minmax(min(240px,100%),1fr))",
	gap: "24px 24px",
};
const ROW: React.CSSProperties = { display: "flex", flexWrap: "wrap", gap: 8 };
const SPECS: Record<OwnerForm["type"], string> = {
	House: "Houses",
	Apartment: "Apartments",
	Commercial: "Commercial",
	Land: "Land",
};

/** approved agents who work near the home, the best fit first */
function matches(all: Agent[], o: OwnerForm) {
	const area = KIGALI.includes(o.district) ? "Kigali" : o.district;
	return all
		.map((a) => {
			const near = a.city === area ? 2 : a.city === "Nationwide" ? 1 : 0;
			const fit = a.spec === SPECS[o.type] || a.spec === "All kinds of homes";
			return { ...a, near, fit, score: near + (fit ? 4 : 0) };
		})
		.filter((a) => a.near)
		.sort((x, y) => y.score - x.score);
}

export function ownerRows(o: OwnerForm): [string, string][] {
	const sell = o.purpose === "Sell it";
	return [
		["I want to", o.purpose],
		[
			"Property",
			o.type +
				(o.beds && o.type !== "Land" && o.type !== "Commercial"
					? `, ${o.beds} bedrooms`
					: "") +
				(o.size ? `, ${o.size} m²` : ""),
		],
		["Location", `${o.sector}, ${o.district}`],
		[
			sell ? "Expected price" : "Expected rent",
			o.price ? `Rwf ${o.price}${sell ? "" : " per month"}` : "Not sure yet",
		],
		...(o.upi ? ([["Parcel number", o.upi]] as [string, string][]) : []),
		["Contact", `${o.name}, ${o.contact === "Email" ? o.email : o.phone}`],
		["Contact by", o.contact],
	];
}

function Steps({ list, at }: { list: string[]; at: number }) {
	return (
		<ol className="w-prog">
			{list.map((l, i) => (
				<li key={l} className={i <= at ? "on" : ""}>
					{l}
				</li>
			))}
		</ol>
	);
}

function HowItWorks({ title, steps }: { title: string; steps: string[] }) {
	return (
		<aside>
			<div className="kd-card">
				<h2 className="k-h3" style={{ marginBottom: 16 }}>
					{title}
				</h2>
				<ol className="kd-steps">
					{steps.map((t, i) => (
						<li key={t} className={i === 0 ? "now" : ""}>
							<b>{t}</b>
						</li>
					))}
				</ol>
			</div>
		</aside>
	);
}
export { HowItWorks, Steps };

export function AskAnAgent() {
	return (
		<NeedUser>
			<AskForm />
		</NeedUser>
	);
}

function AskForm() {
	const router = useRouter();
	const site = useSite();
	const me = useMe().data;
	const all = useAgents().data ?? [];
	const open = useOwnerRequest().data?.open;
	const [o, setO, forget] = useKept<OwnerForm>("im-ask-an-agent", {
		...START,
		name: me?.name ?? "",
		phone: me?.phone ?? "",
		email: me?.email ?? "",
	});
	const [sending, setSending] = useState(false);
	// the contact details start from the account, once it has loaded
	// biome-ignore lint/correctness/useExhaustiveDependencies: fill once, when the person loads
	useEffect(() => {
		if (!me) return;
		setO((x) => ({
			...x,
			name: x.name || me.name,
			phone: x.phone || (me.phone ?? ""),
			email: x.email || me.email,
		}));
	}, [me?.id]);
	const [stepText, setStep] = useParam("step", "1");
	const step = Math.max(0, Math.min(2, (Number(stepText) || 1) - 1));
	const [e, setE] = useState<Partial<Record<keyof OwnerForm, string>>>({});
	const [key, setKey] = useState("");
	const set = <K extends keyof OwnerForm>(k: K, v: OwnerForm[K]) => {
		setO((x) => ({ ...x, [k]: v }));
		setE((x) => ({ ...x, [k]: "" }));
	};
	const sell = o.purpose === "Sell it";
	const rooms = o.type === "House" || o.type === "Apartment";
	const pick = <K extends "purpose" | "type" | "contact" | "place">(
		k: K,
		list: OwnerForm[K][],
		label: string,
	) => (
		// biome-ignore lint/a11y/useSemanticElements: the design's segmented control and map; a fieldset adds a border and padding the design CSS does not reset
		<div role="group" aria-label={label}>
			<span className="k-label">{label}</span>
			<div style={ROW}>
				{list.map((v) => (
					<button
						key={v}
						type="button"
						aria-pressed={o[k] === v}
						onClick={() => set(k, v)}
						className={`k-chip ${o[k] === v ? "on" : ""}`}
					>
						{v}
					</button>
				))}
			</div>
		</div>
	);
	const err = (k: keyof OwnerForm) =>
		e[k] ? (
			<span role="alert" className="k-err">
				{e[k]}
			</span>
		) : null;
	const field = (
		k: "sector" | "beds" | "size" | "upi" | "name" | "phone" | "email",
		label: string,
		ph: string,
		extra: React.InputHTMLAttributes<HTMLInputElement> = {},
	) => (
		<label>
			<span className="k-label">{label}</span>
			<input
				type="text"
				value={o[k]}
				aria-invalid={!!e[k]}
				onChange={(x) => set(k, x.target.value)}
				placeholder={ph}
				className="k-input"
				{...extra}
			/>
		</label>
	);
	const go = (i: number) => {
		window.scrollTo(0, 0);
		setE({});
		setStep(String(i + 1));
	};
	const next = () => {
		const x: typeof e = {};
		if (step === 0) {
			if (!o.district) x.district = "Choose the district.";
			if (!o.sector.trim()) x.sector = "Enter the sector or neighbourhood.";
		} else if (step === 1) {
			if (!o.name.trim()) x.name = "Enter your name.";
			if (o.phone.replace(/\D/g, "").length < 9)
				x.phone = "Enter a full phone number.";
			if (
				o.email.trim()
					? !/^\S+@\S+\.\S+$/.test(o.email.trim())
					: o.contact === "Email"
			)
				x.email = "Enter a valid email address.";
		} else {
			if (!o.agents.length) x.agents = "Choose at least one agent.";
			if (!o.consent) x.consent = "Tick the box to send your request.";
		}
		if (Object.keys(x).length) {
			setE(x);
			return setTimeout(
				() =>
					document.querySelector(".k-err")?.scrollIntoView({ block: "center" }),
				60,
			);
		}
		if (step === 2) {
			setSending(true);
			return store
				.sendOwnerRequest(o)
				.then(() => {
					forget();
					router.push("/ask-an-agent/request");
				})
				.catch((x) => store.say(problem(x)))
				.finally(() => setSending(false));
		}
		// the best agents are ticked for people, once for each kind of home and place
		const k = [o.purpose, o.type, o.district].join("|");
		if (step === 1 && k !== key) {
			const m = matches(all, o);
			const fit = m.filter((a) => a.fit);
			setKey(k);
			setO((x) => ({
				...x,
				agents: (fit.length ? fit : m.slice(0, 1))
					.slice(0, site.maxAgents)
					.map((a) => a.userId),
			}));
		}
		go(step + 1);
	};

	return (
		<div className="page">
			<div className="w w-form">
				<div>
					<h1 className="k-h1">Ask an agent to sell or rent out your home</h1>
					{open && (
						<p className="kd-note" style={{ margin: "16px 0" }}>
							You already have a request waiting.{" "}
							<Link className="k-link" href="/ask-an-agent/request">
								See it
							</Link>{" "}
							and choose an agent, or cancel it, before you ask again.
						</p>
					)}
					<Steps list={["Your home", "Your details", "Agents"]} at={step} />
					{step === 0 && (
						<>
							<h2 className="k-h2" style={{ marginBottom: 24 }}>
								About your home
							</h2>
							<div style={GRID}>
								<div style={{ gridColumn: "1/-1" }}>
									{pick("purpose", ["Sell it", "Rent it out"], "I want to")}
								</div>
								<div style={{ gridColumn: "1/-1" }}>
									{pick(
										"type",
										["House", "Apartment", "Commercial", "Land"],
										"Type",
									)}
								</div>
								<div>
									<label>
										<span className="k-label">District</span>
										<select
											value={o.district}
											aria-invalid={!!e.district}
											onChange={(x) => set("district", x.target.value)}
											className="k-input"
										>
											<DistrictOptions />
										</select>
									</label>
									{err("district")}
								</div>
								<div>
									{field("sector", "Sector or neighbourhood", "Kagarama")}
									{err("sector")}
								</div>
								{rooms && (
									<div>
										{field("beds", "Bedrooms", "4", { inputMode: "numeric" })}
									</div>
								)}
								<div>
									{field("size", "Size in m² (optional)", "320", {
										inputMode: "numeric",
									})}
								</div>
								<div className="has-tip">
									<label>
										<span className="k-label">
											{sell
												? "Expected price in Rwf"
												: "Expected monthly rent in Rwf"}
										</span>
										<input
											value={o.price}
											onChange={(x) => {
												const d = x.target.value.replace(/\D/g, "");
												set(
													"price",
													d ? Number(d).toLocaleString("en-US") : "",
												);
											}}
											inputMode="numeric"
											placeholder={sell ? "185,000,000" : "900,000"}
											className="k-input"
										/>
									</label>
									<Tip text="Leave empty if you are not sure. The agent can advise you." />
								</div>
								<div className="has-tip">
									{field(
										"upi",
										"Parcel number, UPI (optional)",
										"1/02/03/04/1234",
									)}
									<Tip text="Helps the agent check the title. Never shown publicly." />
								</div>
								<div style={{ gridColumn: "1/-1" }}>
									<label>
										<span className="k-label">
											Anything the agent should know? (optional)
										</span>
										<textarea
											rows={4}
											value={o.note}
											onChange={(x) => set("note", x.target.value)}
											placeholder="Tenants are leaving in March. My brother has the keys."
											className="k-input"
											style={{ resize: "vertical" }}
										/>
									</label>
								</div>
							</div>
						</>
					)}
					{step === 1 && (
						<>
							<h2 className="k-h2" style={{ marginBottom: 24 }}>
								How agents can reach you
							</h2>
							<div style={GRID}>
								<div>
									{field("name", "Full name", "Diane Uwimana", {
										autoComplete: "name",
									})}
									{err("name")}
								</div>
								<div>
									{field("phone", "Phone or WhatsApp", "+250 788 000 000", {
										type: "tel",
										autoComplete: "tel",
									})}
									{err("phone")}
								</div>
								<div>
									{field(
										"email",
										o.contact === "Email" ? "Email" : "Email (optional)",
										"diane@example.com",
										{ type: "email", autoComplete: "email" },
									)}
									{err("email")}
								</div>
								{pick(
									"contact",
									["WhatsApp", "Phone call", "Email"],
									"Contact me by",
								)}
								{pick("place", ["In Rwanda", "Abroad"], "Where I live now")}
							</div>
						</>
					)}
					{step === 2 && (
						<>
							<h2
								className="k-h2"
								style={{ marginBottom: 8 }}
							>{`Agents in ${o.district}`}</h2>
							<p className="t-text" style={{ margin: "0 0 24px" }}>
								Choose up to three. They see your phone number only after they
								accept.
							</p>
							{!matches(all, o).length && (
								<p className="kd-note" style={{ marginBottom: 16 }}>
									No agent works in {o.district} on Imitungo Market yet. You can list the home
									yourself on List your home.
								</p>
							)}
							<div className="k-box">
								{matches(all, o).map((a) => {
									const on = o.agents.includes(a.userId);
									const off = !on && o.agents.length >= site.maxAgents;
									return (
										<label
											key={a.userId}
											style={{
												display: "flex",
												gap: 16,
												alignItems: "center",
												padding: "16px 20px",
												borderBottom: "1px solid var(--line)",
												cursor: off ? "not-allowed" : "pointer",
												background: on ? "var(--ground)" : "var(--paper)",
											}}
										>
											<input
												type="checkbox"
												checked={on}
												disabled={off}
												onChange={() =>
													set(
														"agents",
														on
															? o.agents.filter((x) => x !== a.userId)
															: [...o.agents, a.userId],
													)
												}
												className="k-check"
											/>
											<span className="k-av">{initials(a.name)}</span>
											<span style={{ flex: 1, minWidth: 0 }}>
												<span className="t-title" style={{ display: "block" }}>
													{a.name}
												</span>
												<span
													className="t-small"
													style={{
														display: "block",
														color: "var(--mute)",
														marginTop: 3,
													}}
												>{`${a.agency}, ${a.spec}`}</span>
											</span>
										</label>
									);
								})}
							</div>
							{err("agents")}
							<h3 className="k-h2" style={{ margin: "32px 0 16px" }}>
								Your request
							</h3>
							<div className="k-box">
								{ownerRows(o).map(([k, v]) => (
									<div key={k} className="kd-kv">
										<span>{k}</span>
										<span>{v}</span>
									</div>
								))}
							</div>
							<label
								className="t-text"
								style={{
									display: "flex",
									gap: 12,
									alignItems: "flex-start",
									marginTop: 24,
									color: "var(--ink2)",
									cursor: "pointer",
								}}
							>
								<input
									type="checkbox"
									checked={o.consent}
									onChange={() => set("consent", !o.consent)}
									className="k-check"
									style={{ marginTop: 2 }}
								/>
								<span>
									I own this property or have the owner's permission, and I
									agree that Imitungo Market shares this request with the agents
									I chose.
								</span>
							</label>
							{err("consent")}
						</>
					)}
					<div className="w-formfoot">
						<button
							type="button"
							className="k-btn sec"
							onClick={() =>
								step ? go(step - 1) : router.push("/list-your-home")
							}
						>
							Back
						</button>
						<button type="button" className="k-btn" disabled={sending || !!open} onClick={next}>
							{sending ? "Sending..." : step === 2 ? "Send request" : "Continue"}
						</button>
					</div>
				</div>
				<HowItWorks
					title="How it works"
					steps={[
						"You send one request, free",
						`Up to ${agentsWord(site.maxAgents)} get it`,
						`They answer within ${site.replyHours} hours`,
						"You choose one",
					]}
				/>
			</div>
		</div>
	);
}

export function MyAgentRequest() {
	return (
		<NeedUser>
			<RequestStatus />
		</NeedUser>
	);
}

function RequestStatus() {
	const router = useRouter();
	const req = useOwnerRequest();
	const site = useSite();
	const q = req.data;
	const [asking, setAsking] = useState(false);
	if (req.isPending) return <div className="page" />;
	if (!q)
		return (
			<div className="page">
				<div className="w" style={{ paddingTop: "var(--top)" }}>
					<div className="k-empty">
						<h1 className="k-h3">You have no agent request</h1>
						<p className="k-p">
							Ask up to {agentsWord(site.maxAgents)} to sell or rent out your home.
						</p>
						<button
							type="button"
							className="k-btn"
							onClick={() => router.push("/ask-an-agent")}
						>
							Ask an agent
						</button>
					</div>
				</div>
			</div>
		);
	const mine = q.answers.find((a) => a.status === "Your agent");
	const ok = q.answers.filter((a) => a.status === "Accepted").length;
	const waiting = q.answers.filter((a) => a.status === "Waiting");
	const n = q.answers.length;
	const title = mine
		? `${mine.name} is your agent`
		: ok
			? `${ok}${ok === 1 ? " agent is" : " agents are"} ready to help`
			: waiting.length
				? `Request sent to ${n}${n === 1 ? " agent" : " agents"}`
				: "No agent could take this request yet";
	const sub = mine
		? "Next, agree a time to visit your home."
		: ok
			? "Message them, then choose one."
			: waiting.length
				? `They have ${site.replyHours} hours to answer. We email you when one does.`
				: "Our team is asking other agents near you.";
	return (
		<div className="page">
			<div className="w w-form">
				<div>
					<h1 className="k-h1">{title}</h1>
					<p className="k-p" style={{ margin: "8px 0 var(--title)" }}>
						{sub}
					</p>
					<div className="k-box">
						{q.answers.map((a) => (
							<div key={a.id} className="w-agrow">
								<span className="k-av">{initials(a.name)}</span>
								<div style={{ flex: 1, minWidth: 150 }}>
									<Link className="t-title" href={`/agents/${a.slug}` as Route}>
										{a.name}
									</Link>
									<div className="k-small">{a.agency}</div>
								</div>
								<span className="k-small">{a.status}</span>
								{(a.status === "Accepted" || a.status === "Your agent") && (
									<div className="k-row" style={{ flexBasis: "100%" }}>
										{!mine && q.open && (
											<button
												type="button"
												className="k-btn sec sm"
												onClick={() => void store.chooseAgent(q.id, a.id, a.name)}
											>
												Choose this agent
											</button>
										)}
										{a.conversationId && (
											<button
												type="button"
												className="k-btn sec sm"
												onClick={() => router.push(`/messages?t=${a.conversationId}` as Route)}
											>
												Message
											</button>
										)}
									</div>
								)}
							</div>
						))}
					</div>
				</div>
				<aside>
					<div className="kd-card" style={{ padding: 0 }}>
						<h2 className="k-h3" style={{ padding: "16px 16px 8px" }}>
							What you sent
						</h2>
						<div className="kd-kv">
							<span>Request</span>
							<span>{q.ref}</span>
						</div>
						{ownerRows(q).map(([k, v]) => (
							<div key={k} className="kd-kv">
								<span>{k}</span>
								<span>{v}</span>
							</div>
						))}
					</div>
					{!q.open ? null : !asking ? (
						<button
							type="button"
							className="k-link bad"
							onClick={() => setAsking(true)}
						>
							Cancel request
						</button>
					) : (
						<div className="kd-card">
							<p className="t-text" style={{ marginBottom: 16 }}>
								Cancel this request? The agents see that you no longer need
								them.
							</p>
							<div className="k-row">
								<button
									type="button"
									className="k-btn bad sm"
									onClick={async () => {
										if (await store.cancelOwnerRequest(q.id)) router.push("/list-your-home");
									}}
								>
									Cancel request
								</button>
								<button
									type="button"
									className="k-btn sec sm"
									onClick={() => setAsking(false)}
								>
									Keep request
								</button>
							</div>
						</div>
					)}
				</aside>
			</div>
		</div>
	);
}
