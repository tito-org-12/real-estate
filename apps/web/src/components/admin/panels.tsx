"use client";
/* The Admin panels. One at a time; a question (Confirm) takes the place of the open one,
   and Go back brings it back as it was (the panel stays mounted, hidden). */
import { UploadSimple } from "@phosphor-icons/react";
import { useId, useState } from "react";
import { Mid } from "@/components/dash/panels";
import { SidePanel } from "@/components/im/side-panel";
import { admin, up, useAdmin } from "@/data/admin-store";
import type { AdminView, GuideCat, StaffRole } from "@/data/admin-types";
import { photo } from "@/data/format";
import {
	AGENT_CHECKS,
	HELP,
	HOME_CHECKS,
	IMG,
	PAGES,
} from "@/data/sample/admin";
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
				<CheckAgent key={panel.name} name={panel.name} hidden={hidden} />
			)}
			{panel?.k === "req" && <OwnerReq key={panel.ref} at={panel.ref} />}
			{panel?.k === "post" && <Guide key={panel.post.id} start={panel.post} />}
			{panel?.k === "add" && <AddStaff />}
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
function CheckHome({ id, hidden }: { id: number; hidden: boolean }) {
	const homes = useAdmin((s) => s.homes);
	const H = homes.find((h) => h.id === id);
	const [ticks, tick] = useTicks();
	const [shot, setShot] = useState(0);
	const [sending, setSending] = useState(false);
	const [why, setWhy] = useState("");
	const [err, setErr] = useState("");
	const whyId = useId();
	if (!H || hidden) return null;
	const shots =
		H.type === "Land"
			? [IMG[H.id], "city", "roofs", "skyline"]
			: [IMG[H.id], "living", "kitchen", "bathroom"];
	const setH = (p: Partial<typeof H>, text: string) =>
		admin.act({ homes: up(homes, "id", H.id, p) }, `${H.title} ${text}`);
	const checking = H.status === "In review";
	const back = () => {
		if (!sending) return setSending(true);
		if (!why.trim()) return setErr("Write what needs to change.");
		setH(
			{ status: "Needs changes", reason: why.trim() },
			`was sent back to ${H.by}`,
		);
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
							onClick={() =>
								setH({ status: "Live", reason: undefined }, "is now live")
							}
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
								d: `Buyers will no longer see it. We will tell ${H.by}.`,
								a: "Hide this home",
								bad: true,
								yes: () => setH({ status: "Hidden" }, "was hidden"),
							})
						}
					>
						Hide this home
					</button>
				) : H.status === "Hidden" ? (
					<button
						type="button"
						className="k-btn"
						onClick={() => setH({ status: "Live" }, "is live again")}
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
			<div
				className="k-pic"
				role="img"
				aria-label={H.title}
				style={{
					aspectRatio: "16/9",
					marginBottom: 8,
					backgroundImage: `url('${photo(shots[shot] ?? shots[0])}')`,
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
							backgroundImage: `url('${photo(n)}')`,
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
						onChange={() =>
							admin.set({
								homes: up(homes, "id", H.id, { checked: !H.checked }),
							})
						}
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

/* Check an agent: details, the checks; approve, reject, suspend or let back in */
function CheckAgent({ name, hidden }: { name: string; hidden: boolean }) {
	const agents = useAdmin((s) => s.agents);
	const homes = useAdmin((s) => s.homes);
	const A = agents.find((a) => a.name === name);
	const [ticks, tick] = useTicks();
	if (!A || hidden) return null;
	const setA = (p: Partial<typeof A>, text: string) =>
		admin.act({ agents: up(agents, "name", A.name, p) }, `${A.name} ${text}`);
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
						<button
							type="button"
							className="k-btn sec"
							onClick={() =>
								admin.confirm({
									t: `Reject ${A.name}?`,
									d: "They can apply again with new documents.",
									a: "Reject",
									bad: true,
									yes: () =>
										admin.act(
											{ agents: agents.filter((a) => a.name !== A.name) },
											`${A.name}'s application was rejected`,
										),
								})
							}
						>
							Reject
						</button>
						<button
							type="button"
							className="k-btn"
							disabled={ticks.length < AGENT_CHECKS.length}
							onClick={() =>
								setA(
									{ status: "Approved", since: "Since today" },
									"was approved",
								)
							}
						>
							Approve agent
						</button>
					</>
				) : A.status === "Approved" ? (
					<button
						type="button"
						className="k-btn sec"
						onClick={() =>
							admin.confirm({
								t: `Suspend ${A.name}?`,
								d: "Their homes will be hidden and they will not get new owner requests.",
								a: "Suspend",
								bad: true,
								yes: () =>
									admin.act(
										{
											agents: up(agents, "name", A.name, {
												status: "Suspended",
											}),
											homes: homes.map((h) =>
												h.by === A.name && h.status === "Live"
													? { ...h, status: "Hidden" }
													: h,
											),
										},
										`${A.name} was suspended`,
									),
							})
						}
					>
						Suspend
					</button>
				) : (
					<button
						type="button"
						className="k-btn"
						onClick={() =>
							setA({ status: "Approved" }, "can use Imitungo Market again")
						}
					>
						Let back in
					</button>
				)
			}
		>
			<Rows
				rows={[
					["Agency", A.agency],
					["Works in", A.areas],
					["Phone", A.phone],
					["Email", A.email],
					["Homes on Imitungo Market", String(A.homes)],
					...(A.status === "Applied"
						? ([["Documents", "National ID, agency letter, profile photo"]] as [
								string,
								string,
							][])
						: []),
				]}
			/>
			{A.status === "Applied" && (
				<>
					<h3 className="k-h2 kd-sech">Checks before approval</h3>
					<Checks list={AGENT_CHECKS} ticks={ticks} tick={tick} />
				</>
			)}
		</SidePanel>
	);
}

/* An owner request: what the owner wrote, and up to N agents to send it to */
function OwnerReq({ at }: { at: string }) {
	const reqs = useAdmin((s) => s.reqs);
	const agents = useAdmin((s) => s.agents);
	const maxText = useAdmin((s) => s.settings.maxAgents);
	const R = reqs.find((r) => r.ref === at);
	const [picks, setPicks] = useState<string[]>([]);
	if (!R) return null;
	const max = Number(maxText) || 3;
	const can = R.status === "No agent" || R.status === "No reply";
	const district = R.home.split(", ")[1] ?? "";
	const near = (areas: string) => (areas.includes(district) ? 1 : 0);
	const list = agents
		.filter((a) => a.status === "Approved" && !R.agents.includes(a.name))
		.sort((a, b) => near(b.areas) - near(a.areas));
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
						onClick={() =>
							admin.act(
								{
									reqs: up(reqs, "ref", R.ref, {
										status: "Waiting",
										agents: picks,
									}),
								},
								`Request from ${R.owner} was sent to ${picks.join(", ")}`,
							)
						}
					>
						Send request
					</button>
				) : undefined
			}
		>
			<p className="kd-note" style={{ margin: "0 0 24px" }}>
				{R.note}
			</p>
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
						<h3 className="k-h2">Send to agents</h3>
						<span className="k-small">
							{picks.length} of {max} chosen
						</span>
					</div>
					<div className="k-box">
						{list.map((a) => {
							const on = picks.includes(a.name);
							return (
								<label key={a.name} className="kd-pick">
									<input
										type="checkbox"
										className="k-check"
										checked={on}
										disabled={!on && picks.length >= max}
										onChange={() =>
											setPicks((p) =>
												on ? p.filter((x) => x !== a.name) : [...p, a.name],
											)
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

/* New guide / Edit guide */
function Guide({
	start,
}: {
	start: {
		id: number;
		title: string;
		cat: GuideCat;
		body: string;
		by?: string;
	};
}) {
	const posts = useAdmin((s) => s.posts);
	const me = useAdmin(
		(s) => s.team.find((t) => t.role === s.staff) ?? s.team[0],
	);
	const [p, setP] = useState(start);
	const [err, setErr] = useState("");
	const ids = useId();
	const save = (status: "Draft" | "Published") => {
		if (!p.title.trim()) return setErr("Give the guide a title.");
		const row = {
			...p,
			title: p.title.trim(),
			status,
			by: p.by || me.name,
			when: status === "Published" ? "Today" : "Not published",
		};
		admin.act(
			{
				posts: p.id
					? up(posts, "id", p.id, row)
					: [
							{ ...row, id: Math.max(0, ...posts.map((x) => x.id)) + 1 },
							...posts,
						],
			},
			status === "Published" ? "Guide published" : "Draft saved",
		);
	};
	return (
		<SidePanel
			title={p.id ? "Edit guide" : "New guide"}
			onClose={admin.close}
			width={680}
			plain
			foot={
				<>
					<button
						type="button"
						className="k-btn sec"
						onClick={() => save("Draft")}
					>
						Save draft
					</button>
					<button
						type="button"
						className="k-btn"
						onClick={() => save("Published")}
					>
						Publish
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
						aria-invalid={!!err}
						aria-describedby={err ? `${ids}-err` : undefined}
						onChange={(e) => {
							setP({ ...p, title: e.target.value });
							setErr("");
						}}
					/>
					{err && (
						<span className="k-err" id={`${ids}-err`} role="alert">
							{err}
						</span>
					)}
				</div>
				<div>
					<label className="k-label" htmlFor={`${ids}-c`}>
						Category
					</label>
					<select
						id={`${ids}-c`}
						className="k-input"
						value={p.cat}
						onChange={(e) => setP({ ...p, cat: e.target.value as GuideCat })}
					>
						<option>Buying</option>
						<option>Selling</option>
						<option>Renting</option>
					</select>
				</div>
				<div>
					<span className="k-label">Cover photo</span>
					{/* TODO(integration): upload the cover with src/lib/cloudinary.ts; the sample keeps nothing */}
					<label
						className="k-drop"
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							minHeight: 46,
							cursor: "pointer",
						}}
					>
						<span className="k-link">
							<UploadSimple className="ic" size={20} />
							Choose a photo
						</span>
						<input type="file" accept="image/*" className="k-file" />
					</label>
				</div>
				<div className="k-wide">
					<label className="k-label" htmlFor={`${ids}-b`}>
						Text
					</label>
					<textarea
						id={`${ids}-b`}
						className="k-input"
						rows={12}
						value={p.body}
						onChange={(e) => setP({ ...p, body: e.target.value })}
					/>
				</div>
			</div>
		</SidePanel>
	);
}

const ROLES: StaffRole[] = ["Home checker", "Support", "Editor", "Admin"];

function AddStaff() {
	const team = useAdmin((s) => s.team);
	const [f, setF] = useState({ name: "", email: "", role: ROLES[0] });
	const [err, setErr] = useState("");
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
		admin.act(
			{ team: [...team, { name, email, role: f.role, status: "Invited" }] },
			`${name} was invited as ${f.role.toLowerCase()}`,
		);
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
				<button type="button" className="k-btn" onClick={save}>
					Send invite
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
	return (
		<Mid label={ask.t} alert onClose={admin.closeAsk}>
			<h2 className="k-h3">{ask.t}</h2>
			<p className="k-p" style={{ margin: "8px 0 24px" }}>
				{ask.d}
			</p>
			<div className="k-row" style={{ justifyContent: "flex-end" }}>
				<button type="button" className="k-btn sec" onClick={admin.closeAsk}>
					Go back
				</button>
				<button
					type="button"
					className={`k-btn ${ask.bad ? "bad" : ""}`}
					onClick={ask.yes}
				>
					{ask.a}
				</button>
			</div>
		</Mid>
	);
}
