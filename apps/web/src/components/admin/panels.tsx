"use client";
/* The Admin panels. One at a time; a question (Confirm) takes the place of the open one,
   and Go back brings it back as it was (the panel stays mounted, hidden). */
import { UploadSimple } from "@phosphor-icons/react";
import { useId, useState } from "react";
import { Mid } from "@/components/dash/panels";
import { SidePanel } from "@/components/im/side-panel";
import { PAY_WORD, partsOf, useAdminAgents, useAdminHomes, useAdminRequests, useAdminStaff } from "@/data/admin-data";
import { type AdminAsk, admin, up, useAdmin } from "@/data/admin-store";
import type { AdminView, GuideCat, Payment, Post, StaffRole } from "@/data/admin-types";
import { photo } from "@/data/format";
import { useSite } from "@/data/hooks";
import {
	AGENT_CHECKS,
	HELP,
	HOME_CHECKS,
	PAGES,
} from "@/data/admin-pages";
import { uploadGuideCover } from "@/lib/upload";
import { problem } from "@/utils/orpc";
import { rwf, tagOf } from "./nav";

export function AdminPanels({ view }: { view: AdminView }) {
	const panel = useAdmin((s) => s.panel);
	const ask = useAdmin((s) => s.ask);
	const hidden = !!ask;
	return (
		<>
			{panel?.k === "home" && (
				<CheckHome key={panel.id} id={panel.id} hidden={hidden} />
			)}
			{panel?.k === "agent" && (
				<CheckAgent key={panel.id} id={panel.id} hidden={hidden} />
			)}
			{panel?.k === "req" && <OwnerReq key={panel.ref} at={panel.ref} />}
			{panel?.k === "post" && <Guide key={panel.post?.id ?? "new"} start={panel.post} />}
			{panel?.k === "add" && <AddStaff />}
			{panel?.k === "pay" && <RecordPayment />}
			{panel?.k === "help" && <Help view={view} />}
			{ask && <Confirm />}
		</>
	);
}

/** the checks of a panel: which ones are ticked */
function useTicks() {
	const [ticks, setTicks] = useState<number[]>([]);
	const tick = (i: number) =>
		setTicks((t) => (t.includes(i) ? t.filter((x) => x !== i) : [...t, i]));
	return [ticks, tick] as const;
}

function Checks({
	list,
	ticks,
	tick,
}: {
	list: string[];
	ticks: number[];
	tick: (i: number) => void;
}) {
	return (
		<div className="k-box" style={{ marginBottom: 24 }}>
			{list.map((t, i) => (
				<label key={t} className="kd-pick">
					<input
						type="checkbox"
						className="k-check"
						checked={ticks.includes(i)}
						onChange={() => tick(i)}
					/>
					<span>{t}</span>
				</label>
			))}
		</div>
	);
}

function Rows({ rows }: { rows: [string, string][] }) {
	return (
		<div className="k-box" style={{ marginBottom: 24 }}>
			{rows.map(([k, v]) => (
				<div key={k} className="kd-kv">
					<span>{k}</span>
					<span>{v}</span>
				</div>
			))}
		</div>
	);
}

const priceOf = (h: { price: number; deal: string }) =>
	rwf(h.price) + (h.deal === "Rent" ? " a month" : "");

/* Check a home: photos, facts, the checks, the land title; approve, send back, hide or show again */
function CheckHome({ id, hidden }: { id: string; hidden: boolean }) {
	const { homes } = useAdminHomes();
	const H = homes.find((h) => h.id === id);
	const [ticks, tick] = useTicks();
	const [shot, setShot] = useState(0);
	const [sending, setSending] = useState(false);
	const [why, setWhy] = useState("");
	const [err, setErr] = useState("");
	const whyId = useId();
	if (!H || hidden) return null;
	const shots = H.photos;
	// a new home, or an edit to a live one waiting for the check
	const checking = H.status === "In review" || !!H.changeWaiting;
	const back = () => {
		if (!sending) return setSending(true);
		if (why.trim().length < 5) return setErr("Write what needs to change.");
		void admin.sendBack(H, why.trim());
	};
	return (
		<SidePanel
			title={H.title}
			badge={<span className={tagOf(H.status)}>{H.status}</span>}
			width={560}
			onClose={admin.close}
			plain
			foot={
				checking ? (
					<>
						<button type="button" className="k-btn sec" onClick={back}>
							{sending ? "Send this message" : "Send back"}
						</button>
						<button
							type="button"
							className="k-btn"
							disabled={ticks.length < HOME_CHECKS.length}
							onClick={() => void admin.approve(H)}
						>
							Approve
						</button>
					</>
				) : H.status === "Live" ? (
					<button
						type="button"
						className="k-btn sec"
						onClick={() =>
							admin.confirm({
								t: `Hide ${H.title}?`,
								d: `Buyers will no longer see it. We email ${H.by} what you write here.`,
								a: "Hide this home",
								bad: true,
								why: "Why is it hidden?",
								yes: (why) => void admin.setVisible(H, false, why),
							})
						}
					>
						Hide this home
					</button>
				) : H.status === "Hidden" ? (
					<button
						type="button"
						className="k-btn"
						onClick={() => void admin.setVisible(H, true)}
					>
						Show again
					</button>
				) : undefined
			}
		>
			{H.reason && (
				<div className="kd-note bad" style={{ marginBottom: 24 }}>
					{H.reason}
				</div>
			)}
			{H.changeWaiting && (
				<div className="kd-note" style={{ marginBottom: 24 }}>
					This home is live. The owner sent an edit; approving it puts the edit on the website.
				</div>
			)}
			<div
				className="k-pic"
				role="img"
				aria-label={H.title}
				style={{
					aspectRatio: "16/9",
					marginBottom: 8,
					backgroundImage: shots[0] ? `url('${photo(shots[shot] ?? shots[0])}')` : undefined,
				}}
			/>
			<div className="kd-photos">
				{shots.map((n, i) => (
					<button
						key={n}
						type="button"
						aria-label="Show this photo"
						aria-pressed={i === shot}
						className="k-pic"
						onClick={() => setShot(i)}
						style={{
							aspectRatio: "4/3",
							backgroundImage: `url('${photo(n, 300)}')`,
							boxShadow: i === shot ? "0 0 0 3px var(--brand)" : undefined,
						}}
					/>
				))}
			</div>
			<Rows
				rows={[
					["Where", H.place],
					["Type", `${H.type}, for ${H.deal.toLowerCase()}`],
					["Price", priceOf(H)],
					["Listed by", H.by],
					["Email", H.ownerEmail],
					["Phone", H.ownerPhone || "Not given"],
					["Parcel number (UPI)", H.upi || "Not given"],
					["Sent", H.sent],
				]}
			/>
			{checking && (
				<>
					<h3 className="k-h2 kd-sech">
						Checks before it goes live
						<span className="k-small">
							{ticks.length} of {HOME_CHECKS.length}
						</span>
					</h3>
					<Checks list={HOME_CHECKS} ticks={ticks} tick={tick} />
				</>
			)}
			<h3 className="k-h2 kd-sech">Land title</h3>
			<div className="k-box">
				<label className="kd-pick">
					<input
						type="checkbox"
						className="k-check"
						checked={!!H.checked}
						disabled={!H.upi}
						onChange={() => void admin.setTitleChecked(H, !H.checked)}
					/>
					<span>
						The parcel number and the owner's name match the land title
					</span>
				</label>
			</div>
			{!H.upi && <span className="k-hint">No parcel number was given.</span>}
			{sending && (
				<div style={{ marginTop: 24 }}>
					<label className="k-label" htmlFor={whyId}>
						What needs to change?
					</label>
					<textarea
						id={whyId}
						className="k-input"
						rows={3}
						value={why}
						placeholder="The person who listed this home will read this"
						aria-invalid={!!err}
						aria-describedby={err ? `${whyId}-err` : undefined}
						onChange={(e) => {
							setWhy(e.target.value);
							setErr("");
						}}
						// biome-ignore lint/a11y/noAutofocus: the field appears because the person asked to write
						autoFocus
					/>
					{err && (
						<span className="k-err" id={`${whyId}-err`} role="alert">
							{err}
						</span>
					)}
				</div>
			)}
		</SidePanel>
	);
}

/* Check an agent: details, the ID, the checks; approve, turn down, pause or let back in */
function CheckAgent({ id, hidden }: { id: string; hidden: boolean }) {
	const { agents } = useAdminAgents();
	const A = agents.find((a) => a.userId === id);
	const [ticks, tick] = useTicks();
	const [asking, setAsking] = useState<"reject" | "suspend" | null>(null);
	const [why, setWhy] = useState("");
	const [err, setErr] = useState("");
	const whyId = useId();
	if (!A || hidden) return null;
	const sendWhy = () => {
		if (why.trim().length < 5) return setErr("Write why. The agent reads this.");
		if (asking) void admin.agentAction(A, asking, why.trim());
	};
	const ask = (what: "reject" | "suspend") => (asking === what ? sendWhy() : setAsking(what));
	return (
		<SidePanel
			title={A.name}
			badge={<span className={tagOf(A.status)}>{A.status}</span>}
			width={560}
			onClose={admin.close}
			plain
			foot={
				A.status === "Applied" ? (
					<>
						<button type="button" className="k-btn sec" onClick={() => ask("reject")}>
							{asking === "reject" ? "Send and turn down" : "Turn down"}
						</button>
						<button
							type="button"
							className="k-btn"
							disabled={ticks.length < AGENT_CHECKS.length}
							onClick={() => void admin.agentAction(A, "approve")}
						>
							Approve agent
						</button>
					</>
				) : A.status === "Approved" ? (
					<button type="button" className="k-btn sec" onClick={() => ask("suspend")}>
						{asking === "suspend" ? "Send and pause" : "Pause this agent"}
					</button>
				) : (
					<button type="button" className="k-btn" onClick={() => void admin.agentAction(A, "restore")}>
						Let back in
					</button>
				)
			}
		>
			{A.reason && (
				<div className="kd-note bad" style={{ marginBottom: 24 }}>
					{A.reason}
				</div>
			)}
			<Rows
				rows={[
					["Agency", A.agency],
					["Works in", A.areas],
					["Phone", A.phone],
					["Email", A.email],
					["National ID", A.nationalId],
					["Live homes", String(A.homes)],
				]}
			/>
			<div style={{ marginTop: 16 }}>
				{A.hasIdPhoto ? (
					<button type="button" className="k-btn sec sm" onClick={() => void admin.openIdPhoto(A)}>
						Open the ID photo
					</button>
				) : (
					<span className="k-hint">No ID photo was sent.</span>
				)}
				<span className="k-hint" style={{ display: "block" }}>
					The link works for 10 minutes, and each opening is written in Team activity.
				</span>
			</div>
			{A.status === "Applied" && (
				<>
					<h3 className="k-h2 kd-sech">Checks before approval</h3>
					<Checks list={AGENT_CHECKS} ticks={ticks} tick={tick} />
				</>
			)}
			{asking && (
				<div style={{ marginTop: 24 }}>
					<label className="k-label" htmlFor={whyId}>
						{asking === "reject" ? "Why can we not approve it?" : "Why is the agent paused?"}
					</label>
					<textarea
						id={whyId}
						className="k-input"
						rows={3}
						value={why}
						placeholder="The agent reads this in an email"
						aria-invalid={!!err}
						onChange={(e) => {
							setWhy(e.target.value);
							setErr("");
						}}
						// biome-ignore lint/a11y/noAutofocus: the field appears because the person asked to write
						autoFocus
					/>
					{err && (
						<span className="k-err" role="alert">
							{err}
						</span>
					)}
				</div>
			)}
		</SidePanel>
	);
}

/* An owner request: what the owner wrote, the agents asked, and more agents to send it to */
function OwnerReq({ at }: { at: string }) {
	const { reqs } = useAdminRequests();
	const { agents } = useAdminAgents();
	const R = reqs.find((r) => r.ref === at);
	const [picks, setPicks] = useState<string[]>([]);
	// Admin settings: how many agents one request asks at a time
	const max = useSite().maxAgents;
	if (!R) return null;
	const can = R.status === "No agent" || R.status === "No reply" || R.status === "Waiting";
	const near = (a: { areas: string; market: string }) =>
		a.areas.includes(R.district) ? 2 : a.market === "Nationwide" ? 1 : 0;
	const list = agents
		.filter((a) => a.status === "Approved" && !R.asked.some((x) => x.id === a.userId))
		.sort((a, b) => near(b) - near(a));
	const names = (ids: string[]) =>
		ids.map((id) => agents.find((a) => a.userId === id)?.name ?? "").join(", ");
	return (
		<SidePanel
			title={R.home}
			badge={<span className={tagOf(R.status)}>{R.status}</span>}
			width={560}
			onClose={admin.close}
			plain
			foot={
				can ? (
					<button
						type="button"
						className="k-btn"
						disabled={!picks.length}
						onClick={() => void admin.askMoreAgents(R, picks, names(picks))}
					>
						Send request
					</button>
				) : undefined
			}
		>
			{R.note && (
				<p className="kd-note" style={{ margin: "0 0 24px" }}>
					{R.note}
				</p>
			)}
			<Rows
				rows={[
					["Request", R.ref],
					["For", R.deal],
					["Expected price", R.price],
					["Owner", R.owner],
					["Lives", R.lives],
					["Contact by", R.by],
					["Agents", R.agents.join(", ") || "None yet"],
				]}
			/>
			{can && (
				<>
					<div className="kd-sech">
						<h3 className="k-h2">Send to more agents</h3>
						<span className="k-small">
							{picks.length} of {max} chosen
						</span>
					</div>
					{!list.length && <p className="k-hint">No other approved agent can take it.</p>}
					<div className="k-box">
						{list.map((a) => {
							const on = picks.includes(a.userId);
							return (
								<label key={a.userId} className="kd-pick">
									<input
										type="checkbox"
										className="k-check"
										checked={on}
										disabled={!on && picks.length >= max}
										onChange={() =>
											setPicks((p) => (on ? p.filter((x) => x !== a.userId) : [...p, a.userId]))
										}
									/>
									<span>
										{a.name}
										<span className="k-small" style={{ display: "block" }}>
											{a.agency}, {a.areas}
										</span>
									</span>
								</label>
							);
						})}
					</div>
				</>
			)}
		</SidePanel>
	);
}

/* New guide / Edit guide. The text is typed in parts: a "## Heading" line, then its text */
const NEW_POST: Post = {
	id: "",
	slug: "",
	title: "",
	cat: "Buying",
	excerpt: "",
	cover: "",
	to: "search-buy",
	cta: "Search homes",
	body: "## First heading\nWhat to say under it.",
	by: "",
	when: "",
	status: "Draft",
};
const TO_WORD: Record<Post["to"], string> = {
	"search-buy": "Search homes to buy",
	"search-rent": "Search homes to rent",
	"list-your-home": "List your home",
};

function Guide({ start }: { start: Post | null }) {
	const [p, setP] = useState<Post>(start ?? NEW_POST);
	const [err, setErr] = useState("");
	const [busy, setBusy] = useState(false);
	const [uploading, setUploading] = useState(false);
	const ids = useId();
	const put = (x: Partial<Post>) => {
		setP({ ...p, ...x });
		setErr("");
	};
	const save = async (publish?: boolean) => {
		if (p.title.trim().length < 3) return setErr("Give the guide a title.");
		if (publish && !p.cover) return setErr("Add a cover photo before you publish.");
		if (publish && !partsOf(p.body).length) return setErr("Write the guide before you publish.");
		setBusy(true);
		await admin.saveGuide(p, publish);
		setBusy(false);
	};
	const cover = async (file: File | undefined) => {
		if (!file) return;
		setUploading(true);
		try {
			put({ cover: await uploadGuideCover(file) });
		} catch (e) {
			setErr(e instanceof Error && !("status" in e) ? e.message : problem(e));
		}
		setUploading(false);
	};
	const live = p.status === "Published";
	return (
		<SidePanel
			title={p.id ? "Edit guide" : "New guide"}
			onClose={admin.close}
			width={680}
			plain
			foot={
				<>
					{live ? (
						<button type="button" className="k-btn sec" disabled={busy} onClick={() => save(false)}>
							Take off the website
						</button>
					) : (
						<button type="button" className="k-btn sec" disabled={busy} onClick={() => save()}>
							Save draft
						</button>
					)}
					<button type="button" className="k-btn" disabled={busy || uploading} onClick={() => save(live ? undefined : true)}>
						{live ? "Save changes" : "Publish"}
					</button>
				</>
			}
		>
			<div className="k-grid2">
				<div className="k-wide">
					<label className="k-label" htmlFor={`${ids}-t`}>
						Title
					</label>
					<input
						id={`${ids}-t`}
						className="k-input"
						value={p.title}
						maxLength={140}
						aria-invalid={!!err}
						aria-describedby={err ? `${ids}-err` : undefined}
						onChange={(e) => put({ title: e.target.value })}
					/>
				</div>
				<div>
					<label className="k-label" htmlFor={`${ids}-c`}>
						Category
					</label>
					<select
						id={`${ids}-c`}
						className="k-input"
						value={p.cat}
						onChange={(e) => put({ cat: e.target.value as GuideCat })}
					>
						<option>Buying</option>
						<option>Selling</option>
						<option>Renting</option>
					</select>
				</div>
				<div>
					<span className="k-label">Cover photo</span>
					<label
						className="k-drop"
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							minHeight: 46,
							cursor: "pointer",
							backgroundImage: p.cover ? `url('${photo(p.cover, 600)}')` : undefined,
							backgroundSize: "cover",
							backgroundPosition: "center",
						}}
					>
						<span className="k-link" style={p.cover ? { background: "var(--bg)", padding: "4px 8px" } : undefined}>
							<UploadSimple className="ic" size={20} />
							{uploading ? "Uploading…" : p.cover ? "Choose another photo" : "Choose a photo"}
						</span>
						<input
							type="file"
							accept="image/*"
							className="k-file"
							disabled={uploading}
							onChange={(e) => void cover(e.target.files?.[0])}
						/>
					</label>
				</div>
				<div className="k-wide">
					<label className="k-label" htmlFor={`${ids}-x`}>
						Short summary (under the title)
					</label>
					<input
						id={`${ids}-x`}
						className="k-input"
						maxLength={300}
						value={p.excerpt}
						onChange={(e) => put({ excerpt: e.target.value })}
					/>
				</div>
				<div className="k-wide">
					<label className="k-label" htmlFor={`${ids}-b`}>
						Text
					</label>
					<textarea
						id={`${ids}-b`}
						className="k-input"
						rows={14}
						value={p.body}
						onChange={(e) => put({ body: e.target.value })}
					/>
					<span className="k-small">Start each part with a line like ## Visit twice. The text under it follows.</span>
				</div>
				<div>
					<label className="k-label" htmlFor={`${ids}-to`}>
						Button goes to
					</label>
					<select
						id={`${ids}-to`}
						className="k-input"
						value={p.to}
						onChange={(e) => put({ to: e.target.value as Post["to"] })}
					>
						{(Object.keys(TO_WORD) as Post["to"][]).map((k) => (
							<option key={k} value={k}>
								{TO_WORD[k]}
							</option>
						))}
					</select>
				</div>
				<div>
					<label className="k-label" htmlFor={`${ids}-cta`}>
						Button words
					</label>
					<input
						id={`${ids}-cta`}
						className="k-input"
						maxLength={40}
						value={p.cta}
						onChange={(e) => put({ cta: e.target.value })}
					/>
				</div>
				{err && (
					<span className="k-err k-wide" id={`${ids}-err`} role="alert">
						{err}
					</span>
				)}
			</div>
		</SidePanel>
	);
}

const ROLES: StaffRole[] = ["Home checker", "Support", "Editor", "Admin"];

/* a payment that came in without a request (most often a plan): staff type what they see in MoMo or the bank */
function RecordPayment() {
	const [f, setF] = useState({ email: "", label: "", amount: "", method: "mtn" as Payment["method"], payerRef: "" });
	const [err, setErr] = useState("");
	const [busy, setBusy] = useState(false);
	const ids = useId();
	const put = (p: Partial<typeof f>) => {
		setF({ ...f, ...p });
		setErr("");
	};
	const save = async () => {
		const amount = Number(f.amount.replace(/\D/g, ""));
		if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return setErr("Enter the payer's email address.");
		if (f.label.trim().length < 3) return setErr("Say what it is for, for example Agent plan, September.");
		if (amount < 100) return setErr("Enter the amount in Rwf.");
		if (f.payerRef.trim().length < 3) return setErr("Enter the transaction reference.");
		setBusy(true);
		await admin.recordPayment({ email: f.email.trim(), label: f.label.trim(), amount, method: f.method, payerRef: f.payerRef.trim() });
		setBusy(false);
	};
	const field = (k: "email" | "label" | "amount" | "payerRef", label: string, extra?: React.InputHTMLAttributes<HTMLInputElement>) => (
		<div>
			<label className="k-label" htmlFor={`${ids}-${k}`}>
				{label}
			</label>
			<input id={`${ids}-${k}`} className="k-input" autoComplete="off" value={f[k]} onChange={(e) => put({ [k]: e.target.value })} {...extra} />
		</div>
	);
	return (
		<Mid label="Record a payment" onClose={admin.close}>
			<h2 className="k-h3" style={{ marginBottom: 16 }}>
				Record a payment
			</h2>
			<div className="k-grid2">
				{field("email", "Payer's email", { type: "email" })}
				{field("label", "For", { placeholder: "Agent plan, September 2026" })}
				{field("amount", "Amount in Rwf", { inputMode: "numeric" })}
				<div>
					<label className="k-label" htmlFor={`${ids}-m`}>
						Paid with
					</label>
					<select id={`${ids}-m`} className="k-input" value={f.method} onChange={(e) => put({ method: e.target.value as Payment["method"] })}>
						{(Object.keys(PAY_WORD) as Payment["method"][]).map((k) => (
							<option key={k} value={k}>
								{PAY_WORD[k]}
							</option>
						))}
					</select>
				</div>
				<div className="k-wide">{field("payerRef", "Transaction reference")}</div>
			</div>
			{err && (
				<span className="k-err" role="alert">
					{err}
				</span>
			)}
			<div className="k-row" style={{ marginTop: 32, justifyContent: "flex-end" }}>
				<button type="button" className="k-btn sec" onClick={admin.close}>
					Cancel
				</button>
				<button type="button" className="k-btn" disabled={busy} onClick={save}>
					{busy ? "Saving…" : "Record it"}
				</button>
			</div>
		</Mid>
	);
}

function AddStaff() {
	const { team } = useAdminStaff();
	const [f, setF] = useState({ name: "", email: "", role: ROLES[0] });
	const [err, setErr] = useState("");
	const [busy, setBusy] = useState(false);
	const ids = useId();
	const put = (p: Partial<typeof f>) => {
		setF({ ...f, ...p });
		setErr("");
	};
	const save = () => {
		const name = f.name.trim();
		const email = f.email.trim();
		if (!name || !/^\S+@\S+\.\S+$/.test(email))
			return setErr("Enter a name and a valid email address.");
		if (team.some((t) => t.email.toLowerCase() === email.toLowerCase()))
			return setErr("This person is already on the staff list.");
		setBusy(true);
		void admin.inviteStaff(name, email, f.role).finally(() => setBusy(false));
	};
	return (
		<Mid label="Add staff" onClose={admin.close}>
			<h2 className="k-h3" style={{ marginBottom: 16 }}>
				Add staff
			</h2>
			<div className="k-grid2">
				<div>
					<label className="k-label" htmlFor={`${ids}-n`}>
						Full name
					</label>
					<input
						id={`${ids}-n`}
						className="k-input"
						autoComplete="off"
						value={f.name}
						onChange={(e) => put({ name: e.target.value })}
					/>
				</div>
				<div>
					<label className="k-label" htmlFor={`${ids}-e`}>
						Email
					</label>
					<input
						id={`${ids}-e`}
						className="k-input"
						type="email"
						autoComplete="off"
						value={f.email}
						onChange={(e) => put({ email: e.target.value })}
					/>
				</div>
				<div className="k-wide">
					<label className="k-label" htmlFor={`${ids}-r`}>
						Role
					</label>
					<select
						id={`${ids}-r`}
						className="k-input"
						value={f.role}
						onChange={(e) => put({ role: e.target.value as StaffRole })}
					>
						{ROLES.map((r) => (
							<option key={r}>{r}</option>
						))}
					</select>
				</div>
			</div>
			{err && (
				<span className="k-err" role="alert">
					{err}
				</span>
			)}
			<div
				className="k-row"
				style={{ marginTop: 32, justifyContent: "flex-end" }}
			>
				<button type="button" className="k-btn sec" onClick={admin.close}>
					Cancel
				</button>
				<button type="button" className="k-btn" disabled={busy} onClick={save}>
					{busy ? "Sending…" : "Add to staff"}
				</button>
			</div>
		</Mid>
	);
}

function Help({ view }: { view: AdminView }) {
	return (
		<SidePanel title={PAGES[view]} onClose={admin.close} plain>
			<ol className="kd-help">
				{(HELP[view] ?? HELP.home).map(([t, d]) => (
					<li key={t}>
						<span>
							<b>{t}</b>
							{d}
						</span>
					</li>
				))}
			</ol>
		</SidePanel>
	);
}

function Confirm() {
	const ask = useAdmin((s) => s.ask);
	if (!ask) return null;
	// a new question starts with an empty box
	return <ConfirmBox key={ask.t} ask={ask} />;
}

function ConfirmBox({ ask }: { ask: NonNullable<AdminAsk> }) {
	const [why, setWhy] = useState("");
	const [err, setErr] = useState("");
	const box = useId();
	const yes = () => {
		if (ask.why && why.trim().length < (ask.whyMin ?? 5)) return setErr("Write at least a few words.");
		ask.yes(why.trim());
	};
	return (
		<Mid label={ask.t} alert onClose={admin.closeAsk}>
			<h2 className="k-h3">{ask.t}</h2>
			<p className="k-p" style={{ margin: "8px 0 24px" }}>
				{ask.d}
			</p>
			{ask.why && (
				<div style={{ marginBottom: 24 }}>
					<label className="k-label" htmlFor={box}>
						{ask.why}
					</label>
					<textarea
						id={box}
						className="k-input"
						rows={3}
						maxLength={1000}
						value={why}
						onChange={(e) => {
							setWhy(e.target.value);
							setErr("");
						}}
					/>
					{err && (
						<span className="k-err" role="alert">
							{err}
						</span>
					)}
				</div>
			)}
			<div className="k-row" style={{ justifyContent: "flex-end" }}>
				<button type="button" className="k-btn sec" onClick={admin.closeAsk}>
					Go back
				</button>
				<button type="button" className={`k-btn ${ask.bad ? "bad" : ""}`} onClick={yes}>
					{ask.a}
				</button>
			</div>
		</Mid>
	);
}
