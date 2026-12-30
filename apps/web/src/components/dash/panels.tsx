"use client";
/* The panels of the dashboard. One at a time; a question (Confirm) takes the place of the open one. */
import {
	ChatCircleText,
	UploadSimple,
	WhatsappLogo,
} from "@phosphor-icons/react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useState } from "react";
import { useModal } from "@/components/im/dialog";
import { SidePanel } from "@/components/im/side-panel";
import { Tip } from "@/components/im/tip";
import { DistrictOptions } from "@/components/site/district-select";
import { DASH_TYPE_FROM } from "@/data/dash-data";
import { dash, useDash } from "@/data/dash-store";
import { type DashHome, type DashType, STAGES } from "@/data/dash-types";
import { photo } from "@/data/format";
import { HELP } from "@/data/dash-help";
import { dayWords, momentOf, when } from "@/data/from-api";
import { useBusy, useNotes } from "@/data/hooks";
import { store } from "@/data/store";
import { uploadPhoto } from "@/lib/upload";
import { client, problem, queryClient } from "@/utils/orpc";
import {
	HREF,
	plural,
	priceOf,
	specs,
	tagOf,
	useMine,
	type View,
} from "./mine";

export function Panels({ view }: { view: View }) {
	const panel = useDash((s) => s.panel);
	const ask = useDash((s) => s.ask);
	return (
		<>
			{panel?.k === "edit" && (
				<HomeForm key={panel.home.id} start={panel.home} />
			)}
			{panel?.k === "lead" && <Enquiry id={panel.id} />}
			{panel?.k === "book" && <BookVisit key={panel.id} b={panel} />}
			{panel?.k === "invite" && <Invite />}
			{panel?.k === "home" && !ask && <OneHome id={panel.id} />}
			{panel?.k === "help" && <Help view={view} />}
			{panel?.k === "notes" && <Notes />}
			{ask && <Confirm />}
		</>
	);
}

/* a question in the middle, the dashboard way: title, text, buttons at the end */
export function Mid({
	label,
	alert,
	onClose,
	children,
}: {
	label: string;
	alert?: boolean;
	onClose: () => void;
	children: React.ReactNode;
}) {
	const box = useModal(onClose);
	return (
		// biome-ignore lint/a11y/useKeyWithClickEvents: a click on the dark layer closes; keyboards use Escape
		// biome-ignore lint/a11y/noStaticElementInteractions: see above
		<div
			className="kd-over mid"
			onClick={(e) => e.target === e.currentTarget && onClose()}
		>
			{/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: the role is dialog or alertdialog, both take aria-modal */}
			<div
				className="kd-dialog"
				role={alert ? "alertdialog" : "dialog"}
				aria-modal="true"
				aria-label={label}
				tabIndex={-1}
				ref={box}
			>
				{children}
			</div>
		</div>
	);
}

const money = (v: string) => {
	const d = v.replace(/\D/g, "");
	return d ? Number(d).toLocaleString("en-US") : "";
};
const num = (v: string) => Number(String(v).replace(/\D/g, "")) || 0;
const TYPES: DashType[] = ["House", "Apartment", "Commercial", "Land"];

type Form = {
	title: string;
	deal: "Sale" | "Rent";
	type: DashType;
	district: string;
	sector: string;
	beds: string;
	size: string;
	price: string;
	deposit: string;
	upi: string;
	desc: string;
	furnished: boolean;
	/** the photos already uploaded, kept in this order */
	kept: { publicId: string; alt: string }[];
	/** new photos, uploaded when the form is sent */
	files: File[];
};

const MAX_PHOTOS = 20;

/* Edit home. A new home is added on the website's "List your home", which also puts the pin on the map. */
function HomeForm({ start }: { start: Partial<DashHome> & { id: string } }) {
	const uid = useId();
	const [busy, setBusy] = useState(false);
	const [fail, setFail] = useState("");
	const [f, setF] = useState<Form>(() => ({
		title: start.title ?? "",
		deal: start.deal ?? "Rent",
		type: start.type ?? "House",
		district: start.district ?? "",
		sector: start.sector ?? "",
		beds: start.beds ? String(start.beds) : "",
		size: start.size ? String(start.size) : "",
		price: start.price ? start.price.toLocaleString("en-US") : "",
		deposit: start.deposit ? start.deposit.toLocaleString("en-US") : "",
		upi: start.upi ?? "",
		desc: start.desc ?? "",
		furnished: !!start.furnished,
		kept: start.photoList ?? [],
		files: [],
	}));
	const previews = useMemo(() => f.files.map((x) => URL.createObjectURL(x)), [f.files]);
	useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);
	const count = f.kept.length + f.files.length;
	const [err, setErr] = useState<Partial<Record<keyof Form, string>>>({});
	const put = <K extends keyof Form>(k: K, v: Form[K]) => {
		setF((x) => ({ ...x, [k]: v }));
		setErr((x) => ({ ...x, [k]: "" }));
	};
	const rent = f.deal === "Rent";
	const rooms = f.type === "House" || f.type === "Apartment";
	const submit = async () => {
		const e: typeof err = {};
		if (!f.title.trim()) e.title = "Give the home a short title.";
		if (!f.district) e.district = "Choose the district.";
		if (!f.sector.trim()) e.sector = "Enter the sector.";
		if (!num(f.price)) e.price = "Enter the price in Rwf.";
		if (!rent && !f.upi.trim())
			e.upi = "Enter the parcel number so we can check the title.";
		if (!count) e.kept = "Add at least one photo.";
		if (count > MAX_PHOTOS) e.kept = `At most ${MAX_PHOTOS} photos.`;
		setErr(e);
		if (Object.keys(e).length) return;
		if (start.lat === undefined || start.lng === undefined)
			return setFail("Add a new home on List your home, so it gets its pin on the map.");
		setBusy(true);
		setFail("");
		try {
			const added = [];
			for (const file of f.files) added.push({ publicId: await uploadPhoto(file), alt: "" });
			const why = await dash.saveHome({
				id: start.id,
				version: start.version,
				title: f.title.trim(),
				deal: f.deal === "Rent" ? "rent" : "sale",
				type: DASH_TYPE_FROM[f.type],
				district: f.district,
				sector: f.sector.trim(),
				beds: rooms ? num(f.beds) : 0,
				baths: rooms ? (start.baths ?? 0) : 0,
				size: num(f.size),
				price: num(f.price),
				priceOnRequest: !!start.priceOnRequest,
				deposit: rent ? num(f.deposit) || null : null,
				upi: f.upi.trim() || null,
				description: f.desc,
				furnished: rent && f.furnished,
				garden: !!start.garden,
				lat: start.lat,
				lng: start.lng,
				photos: [...f.kept, ...added],
			});
			setFail(why);
		} catch (x) {
			setFail(x instanceof Error ? x.message : "The photos did not upload. Try again.");
		} finally {
			setBusy(false);
		}
	};
	const input = (
		k: "title" | "sector" | "beds" | "size" | "price" | "deposit" | "upi",
		label: string,
		ph: string,
		o: {
			wide?: boolean;
			money?: boolean;
			numeric?: boolean;
			tip?: string;
		} = {},
	) => (
		<div className={o.wide ? "has-tip k-wide" : "has-tip"} key={k}>
			<label>
				<span className="k-label">{label}</span>
				<input
					className="k-input"
					value={f[k]}
					placeholder={ph}
					inputMode={o.numeric ? "numeric" : "text"}
					aria-invalid={!!err[k] || undefined}
					aria-describedby={err[k] ? `${uid}-${k}` : undefined}
					onChange={(e) =>
						put(k, o.money ? money(e.target.value) : e.target.value)
					}
				/>
			</label>
			{o.tip && <Tip text={o.tip} />}
			{err[k] && (
				<span className="k-err" id={`${uid}-${k}`} role="alert">
					{err[k]}
				</span>
			)}
		</div>
	);
	return (
		<SidePanel
			title="Edit home"
			onClose={dash.close}
			width={560}
			plain
			foot={
				<>
					<button type="button" className="k-btn sec" onClick={dash.close}>
						Cancel
					</button>
					<button type="button" className="k-btn" disabled={busy} onClick={submit}>
						{busy ? "Sending..." : "Send for checking"}
					</button>
				</>
			}
		>
			{fail && (
				<div className="kd-note bad" role="alert" style={{ marginBottom: 24 }}>
					{fail}
				</div>
			)}
			{start.reason && (
				<div className="kd-note bad" style={{ marginBottom: 24 }}>
					{start.reason}
				</div>
			)}
			<div className="k-grid2">
				<div className="k-wide">
					<span className="k-label">This home is for</span>
					<div className="k-row">
						{(["Rent", "Sale"] as const).map((d) => (
							<button
								key={d}
								type="button"
								className="k-chip"
								aria-pressed={f.deal === d}
								onClick={() => put("deal", d)}
							>
								{d}
							</button>
						))}
					</div>
				</div>
				<div className="k-wide">
					<span className="k-label">Type</span>
					<div className="k-row">
						{TYPES.map((t) => (
							<button
								key={t}
								type="button"
								className="k-chip"
								aria-pressed={f.type === t}
								onClick={() => put("type", t)}
							>
								{t}
							</button>
						))}
					</div>
				</div>
				{input("title", "Title", "Family house in Kimironko", { wide: true })}
				<div>
					<label>
						<span className="k-label">District</span>
						<select
							className="k-input"
							value={f.district}
							aria-invalid={!!err.district || undefined}
							onChange={(e) => put("district", e.target.value)}
						>
							<option value="">Choose a district</option>
							<DistrictOptions />
						</select>
					</label>
					{err.district && (
						<span className="k-err" role="alert">
							{err.district}
						</span>
					)}
				</div>
				{input("sector", "Sector", "Kimironko")}
				{rooms && input("beds", "Bedrooms", "3", { numeric: true })}
				{input("size", "Size in m²", "160", { numeric: true })}
				{input(
					"price",
					rent ? "Rent a month in Rwf" : "Price in Rwf",
					rent ? "650,000" : "185,000,000",
					{
						money: true,
						numeric: true,
					},
				)}
				{rent &&
					input("deposit", "Deposit in Rwf", "1,300,000", {
						money: true,
						numeric: true,
					})}
				{input(
					"upi",
					`Parcel number (UPI)${rent ? ", optional" : ""}`,
					"1/02/03/04/1234",
					{
						tip: "Used to check the title. Buyers never see it.",
					},
				)}
				<div className="k-wide">
					<label>
						<span className="k-label">Description</span>
						<textarea
							className="k-input"
							rows={4}
							value={f.desc}
							placeholder="What should people know about this home?"
							onChange={(e) => put("desc", e.target.value)}
						/>
					</label>
				</div>
				{rent && (
					<label className="k-wide k-row t-text" style={{ cursor: "pointer" }}>
						<input
							type="checkbox"
							className="k-check"
							checked={f.furnished}
							onChange={() => put("furnished", !f.furnished)}
						/>
						Furnished
					</label>
				)}
				<div className="k-wide">
					<span className="k-label">Photos of the front and each room</span>
					<label
						className="k-drop"
						style={{
							display: "block",
							padding: 24,
							textAlign: "center",
							cursor: "pointer",
						}}
					>
						<span className="k-link">
							<UploadSimple className="ic" size={20} />
							Choose photos
						</span>
						<input
							type="file"
							accept="image/*"
							multiple
							className="k-file"
							onChange={(e) => {
								const more = [...(e.target.files ?? [])];
								e.target.value = "";
								put("files", [...f.files, ...more]);
							}}
						/>
					</label>
					{count > 0 && (
						<>
							<span className="k-hint">{plural(count, "photo", "photos")}</span>
							<div className="k-row" style={{ marginTop: 8 }}>
								{f.kept.map((p, i) => (
									<button
										key={p.publicId}
										type="button"
										className="k-pic"
										aria-label={`Remove photo ${i + 1}`}
										title="Remove"
										style={{ width: 72, height: 54, backgroundImage: `url('${photo(p.publicId, 200)}')` }}
										onClick={() => put("kept", f.kept.filter((x) => x !== p))}
									/>
								))}
								{f.files.map((file, i) => (
									<button
										key={previews[i]}
										type="button"
										className="k-pic"
										aria-label={`Remove new photo ${i + 1}`}
										title="Remove"
										style={{ width: 72, height: 54, backgroundImage: `url('${previews[i]}')` }}
										onClick={() => put("files", f.files.filter((x) => x !== file))}
									/>
								))}
							</div>
							<span className="k-hint">Choose a photo to remove it.</span>
						</>
					)}
					{err.kept && (
						<span className="k-err" role="alert">
							{err.kept}
						</span>
					)}
				</div>
			</div>
		</SidePanel>
	);
}

/* one enquiry: the message, progress, private note, and the way to answer */
function Enquiry({ id }: { id: string }) {
	const m = useMine();
	const router = useRouter();
	const L = m.s.leads.find((l) => l.id === id);
	if (!L) return null;
	const h = m.home(L.home);
	const contacted = () =>
		L.stage === "New" && dash.setLead(L.id, { stage: "Contacted" });
	return (
		<SidePanel
			title={L.name}
			onClose={dash.close}
			plain
			foot={
				m.isAgency ? undefined : (
					<>
						<button
							type="button"
							className="k-btn sec"
							disabled={!L.phone}
							onClick={() => {
								contacted();
								window.open(`https://wa.me/${L.phone.replace(/\D/g, "")}`, "_blank", "noopener");
							}}
						>
							<WhatsappLogo className="ic" size={20} />
							WhatsApp
						</button>
						<button
							type="button"
							className="k-btn"
							disabled={!L.conversationId}
							onClick={() => {
								contacted();
								router.push(`${HREF.messages}?t=${L.conversationId}` as typeof HREF.messages);
							}}
						>
							<ChatCircleText className="ic" size={20} />
							Message
						</button>
					</>
				)
			}
		>
			<p className="kd-note" style={{ margin: "0 0 24px" }}>
				{L.msg}
			</p>
			<div className="k-box" style={{ marginBottom: 24 }}>
				{[
					["Home", h?.title ?? ""],
					["Price", h ? priceOf(h) : ""],
					["Phone", L.phone],
					["Asked", L.time],
				].map(([k, v]) => (
					<div className="kd-kv" key={k}>
						<span>{k}</span>
						<span>{v}</span>
					</div>
				))}
			</div>
			<span className="k-label">Progress</span>
			<div className="k-row" style={{ marginBottom: 24 }}>
				{STAGES.map((x) => (
					<button
						key={x}
						type="button"
						className="k-chip"
						aria-pressed={L.stage === x}
						onClick={() => dash.setLead(L.id, { stage: x })}
					>
						{x}
					</button>
				))}
			</div>
			{m.isAgency && (
				<label>
					<span className="k-label">Agent</span>
					<select
						className="k-input"
						value={L.agentId ?? ""}
						onChange={(e) => {
							const id = e.target.value || null;
							const who = m.s.team.find((t) => t.userId === id)?.name ?? "";
							void dash.assignLead(L, id, who);
						}}
					>
						<option value="">No agent</option>
						{m.s.team
							.filter((t) => t.status === "Active" && t.userId)
							.map((t) => (
								<option key={t.id} value={t.userId}>
									{t.name}
								</option>
							))}
					</select>
				</label>
			)}
			<label style={{ display: "block", marginTop: 24 }}>
				<span className="k-label">Private note</span>
				<textarea
					className="k-input"
					rows={3}
					value={L.note}
					placeholder="Only you and your team can see this"
					onChange={(e) => dash.setLead(L.id, { note: e.target.value })}
				/>
			</label>
		</SidePanel>
	);
}

const TIMES = ["09:30", "11:00", "14:00", "16:00", "17:30"];
/** the next 7 days, from tomorrow */
const NEXT_DAYS = () => Array.from({ length: 7 }, (_, i) => dayWords(i + 1));

/* Book a visit / Change the time */
function BookVisit({
	b,
}: {
	b: { id: string; home: string; day: number | null; time: string };
}) {
	const router = useRouter();
	const m = useMine();
	const [day, setDay] = useState(b.day);
	const [time, setTime] = useState(b.time);
	const [sending, setSending] = useState(false);
	const home = m.home(b.home);
	const days = NEXT_DAYS();
	// times the owner already has a confirmed visit for this home
	const taken = useBusy(b.home, true).data ?? [];
	const off = (n: number, t: string) => taken.includes(momentOf(n, t).getTime());
	const title = b.id ? "Change the time" : "Book a visit";
	return (
		<Mid label={title} onClose={dash.close}>
			<h2 className="k-h3">{title}</h2>
			<p className="k-p" style={{ margin: "8px 0 24px" }}>
				{home?.title}
			</p>
			<span className="k-label">Day</span>
			<div className="k-row" style={{ marginBottom: 24 }}>
				{days.map((d) => (
					<button
						key={d.n}
						type="button"
						className="k-chip"
						aria-pressed={day === d.n}
						onClick={() => setDay(d.n)}
					>
						{d.s}
					</button>
				))}
			</div>
			<span className="k-label">Time</span>
			<div className="k-row">
				{TIMES.map((t) => (
					<button
						key={t}
						type="button"
						className="k-chip"
						aria-pressed={time === t}
						disabled={day !== null && off(day, t)}
						onClick={() => setTime(t)}
					>
						{t}
					</button>
				))}
			</div>
			<div
				className="k-row"
				style={{ marginTop: 32, justifyContent: "flex-end" }}
			>
				<button type="button" className="k-btn sec" onClick={dash.close}>
					Cancel
				</button>
				<button
					type="button"
					className="k-btn"
					disabled={day === null || !time || sending}
					onClick={async () => {
						if (day === null) return;
						setSending(true);
						const ok = await dash.bookVisit({ id: b.id, home: b.home, day, time });
						setSending(false);
						if (ok) router.push(HREF.visits);
					}}
				>
					{b.id ? "Save new time" : "Request this visit"}
				</button>
			</div>
		</Mid>
	);
}

function Invite() {
	const [name, setName] = useState("");
	const [email, setEmail] = useState("");
	const [err, setErr] = useState("");
	const [busy, setBusy] = useState(false);
	return (
		<Mid label="Invite an agent" onClose={dash.close}>
			<h2 className="k-h3" style={{ marginBottom: 16 }}>
				Invite an agent
			</h2>
			<div className="k-grid2">
				<div>
					<label>
						<span className="k-label">Full name</span>
						<input
							className="k-input"
							value={name}
							onChange={(e) => {
								setName(e.target.value);
								setErr("");
							}}
						/>
					</label>
				</div>
				<div>
					<label>
						<span className="k-label">Email</span>
						<input
							className="k-input"
							type="email"
							placeholder="name@example.com"
							value={email}
							onChange={(e) => {
								setEmail(e.target.value);
								setErr("");
							}}
						/>
					</label>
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
				<button type="button" className="k-btn sec" onClick={dash.close}>
					Cancel
				</button>
				<button
					type="button"
					className="k-btn"
					disabled={busy}
					onClick={async () => {
						if (name.trim().length < 2) return setErr("Enter their name.");
						if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErr("Enter a valid email address.");
						setBusy(true);
						setErr(await dash.invite(name, email));
						setBusy(false);
					}}
				>
					{busy ? "Sending..." : "Send invite"}
				</button>
			</div>
		</Mid>
	);
}

/* one of my homes: price, status, what we asked for, and what can be done with it */
function OneHome({ id }: { id: string }) {
	const m = useMine();
	const H = m.home(id);
	if (!H) return null;
	const ended = H.status === "Sold" || H.status === "Rented";
	const end = H.deal === "Rent" ? "rented" : "sold";
	const enquiries = m.s.leads.filter((l) => l.home === H.id).length;
	const big = (t: string, go: () => void, bad?: boolean) => (
		<button
			key={t}
			type="button"
			className={`k-btn sm ${bad ? "bad" : "sec"}`}
			onClick={go}
		>
			{t}
		</button>
	);
	return (
		<SidePanel
			title={H.title}
			onClose={dash.close}
			plain
			foot={
				// in an agency the agent who listed a home changes it; the manager looks
				ended || m.isAgency ? undefined : (
					<button
						type="button"
						className="k-btn"
						onClick={() => void dash.editHome(H)}
					>
						Edit home
					</button>
				)
			}
		>
			<div
				className="k-pic"
				role="img"
				aria-label={H.title}
				style={{
					aspectRatio: "16/9",
					backgroundImage: H.cover ? `url('${photo(H.cover)}')` : undefined,
				}}
			/>
			<div
				style={{
					display: "flex",
					justifyContent: "space-between",
					gap: 12,
					alignItems: "flex-start",
					margin: "16px 0 24px",
				}}
			>
				<div>
					<div className="t-num" style={{ fontSize: 22 }}>
						{priceOf(H)}
					</div>
					<div className="k-small">
						{H.sector}, {H.district}, {specs(H)}
					</div>
				</div>
				<span className={tagOf(H.status)}>{H.status}</span>
			</div>
			{H.status === "Needs changes" && (
				<div className="kd-note bad" style={{ marginBottom: 24 }}>
					{H.reason}
				</div>
			)}
			<div className="k-box" style={{ marginBottom: 24 }}>
				<div className="kd-kv">
					<span>Views</span>
					<span>{H.views.toLocaleString("en-US")}</span>
				</div>
				<div className="kd-kv">
					<span>Enquiries</span>
					<span>{enquiries}</span>
				</div>
			</div>
			{(H.status === "In review" || H.status === "Needs changes") && (
				<ol className="kd-steps" style={{ marginBottom: 24 }}>
					<li className="ok">
						<b>Sent to Imitungo Market</b>
					</li>
					{H.status === "Needs changes" ? (
						<li className="no">
							<b>Needs a change before it can appear</b>
						</li>
					) : (
						<li className="now">
							<b>Imitungo Market checks it, within 24 hours</b>
						</li>
					)}
					<li>
						<b>It goes on the website</b>
					</li>
				</ol>
			)}
			{m.isAgency && (
				<p className="k-small" style={{ marginBottom: 24 }}>
					Listed by {H.agent || "an agent"}. Only they can change it.
				</p>
			)}
			<div className="k-row" hidden={m.isAgency}>
				{H.status === "Live" && [
					big("Pause", () =>
						dash.setListing(
							H.id,
							{ status: "Paused" },
							`${H.title} is hidden from buyers.`,
						),
					),
					big(`Mark as ${end}`, () =>
						dash.confirm({
							t: `Mark ${H.title} as ${end}?`,
							d: "It leaves the website.",
							a: `Mark as ${end}`,
							yes: () =>
								dash.setListing(
									H.id,
									{ status: H.deal === "Rent" ? "Rented" : "Sold" },
									`${H.title} marked as ${end}.`,
								),
						}),
					),
				]}
				{/* promoting is a payment Imitungo Market's team records: it starts once they mark it paid */}
				{H.status === "Live" &&
					!H.promoteWaiting &&
					big(H.promotedUntil ? "Promote 7 more days" : "Promote", () =>
						dash.confirm({
							t: `Promote ${H.title}?`,
							d: `It shows first in the search for 7 days, with a "Promoted" mark. It costs Rwf 10,000: pay with MoMo or by bank, and it starts once our team sees the payment.`,
							a: "Ask to promote",
							yes: () => void dash.promote(H),
						}),
					)}
				{H.promoteWaiting && (
					<p className="k-small" style={{ margin: "8px 0" }}>
						Promotion waiting for payment. Pay Rwf 10,000, then our team starts it.{" "}
						<button type="button" className="k-link" onClick={() => void dash.cancelPromote(H)}>
							Take it back
						</button>
					</p>
				)}
				{H.promotedUntil && (
					<p className="k-small" style={{ margin: "8px 0" }}>
						Promoted until {new Date(H.promotedUntil).toLocaleDateString("en-GB", { timeZone: "Africa/Kigali", day: "numeric", month: "long" })}.
					</p>
				)}
				{H.status === "Paused" &&
					big("Show again", () =>
						dash.setListing(
							H.id,
							{ status: "Live" },
							`${H.title} is on the website again.`,
						),
					)}
				{(H.status === "In review" || H.status === "Needs changes") &&
					big(
						"Delete",
						() =>
							dash.confirm({
								t: `Delete ${H.title}?`,
								d: "This removes the home and its photos.",
								a: "Delete home",
								bad: true,
								yes: () => dash.removeHome(H.id, H.title),
							}),
						true,
					)}
			</div>
		</SidePanel>
	);
}

function Help({ view }: { view: View }) {
	const [title, steps] = HELP[view] ?? HELP.home;
	return (
		<SidePanel title={title} onClose={dash.close} plain>
			<ol className="kd-help">
				{steps.map(([t, d]) => (
					<li key={t}>
						<span>
							<b>{t}</b>
							{d}
						</span>
					</li>
				))}
			</ol>
			<p className="k-small" style={{ marginTop: 32 }}>
				Write to hello@imitungomarket.com for more help.
			</p>
		</SidePanel>
	);
}

/* the bell: what happened (every email we sent you), newest first. Opening it marks them read; the
   ones that were new stay bold until the panel closes */
function Notes() {
	const router = useRouter();
	const q = useNotes(true);
	const list = q.data ?? [];
	const unread = list.some((n) => !n.readAt);
	useEffect(() => {
		if (!unread) return;
		client.notifications
			.readAll()
			.then(() => queryClient.setQueryData(["notes-unread"], 0))
			.catch(() => {});
	}, [unread]);
	const close = () => {
		dash.close();
		void queryClient.invalidateQueries({ queryKey: ["notes"] });
	};
	return (
		<SidePanel title="Notifications" onClose={close} width={420} flush>
			{q.isPending ? (
				<p className="k-p" style={{ padding: "var(--pad)" }}>
					Loading…
				</p>
			) : q.isError ? (
				<p className="k-p" style={{ padding: "var(--pad)" }}>
					{problem(q.error)}
				</p>
			) : list.length ? (
				list.map((n) => (
					<button
						key={n.id}
						type="button"
						className="kd-pick"
						style={{ width: "100%" }}
						onClick={() => {
							close();
							if (n.link) router.push(n.link as Route);
						}}
					>
						<span>
							<span className={n.readAt ? "t-text" : "t-strong"} style={{ display: "block" }}>
								{n.text}
							</span>
							<span className="k-small">{when(n.createdAt)}</span>
						</span>
					</button>
				))
			) : (
				<button type="button" className="kd-pick" style={{ width: "100%" }} onClick={close}>
					<span className="t-strong">Nothing new</span>
				</button>
			)}
		</SidePanel>
	);
}

function Confirm() {
	const ask = useDash((s) => s.ask);
	if (!ask) return null;
	return (
		<Mid label={ask.t} alert onClose={dash.closeAsk}>
			<h2 className="k-h3">{ask.t}</h2>
			<p className="k-p" style={{ margin: "8px 0 24px" }}>
				{ask.d}
			</p>
			<div className="k-row" style={{ justifyContent: "flex-end" }}>
				<button type="button" className="k-btn sec" onClick={dash.closeAsk}>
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
