"use client";
import {
	Bathtub,
	Bed,
	BuildingApartment,
	CalendarBlank,
	CalendarCheck,
	Car,
	CaretLeft,
	CaretRight,
	ChatCircleText,
	Couch,
	Drop,
	Flag,
	Heart,
	House,
	HouseLine,
	type Icon,
	Lightning,
	Mountains,
	Phone,
	RoadHorizon,
	Ruler,
	ShareNetwork,
	ShieldCheck,
	SquaresFour,
	Storefront,
	Tree,
	WhatsappLogo,
	WifiHigh,
	X,
} from "@phosphor-icons/react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Dialog } from "@/components/im/dialog";
import { needSignIn } from "@/components/im/heart";
import { HomeCard } from "@/components/im/home-card";
import { Fill } from "@/components/im/pic";
import {
	district,
	initials,
	per,
	photo,
	priceText,
	rwf,
	sector,
	sizeText,
	TYPE_WORD,
} from "@/data/format";
import { useBusy, useNearby, useSavedIds, useTalks, useVisits } from "@/data/hooks";
import { HOURS, WHY } from "@/data/help";
import { store, useStore } from "@/data/store";
import { client, problem } from "@/utils/orpc";
import type { Home, HomeType } from "@/data/types";
import { searchHref, useParam } from "@/lib/link-state";
import { SpotMap } from "./area-map";

const TYPE_ICON: Record<HomeType, Icon> = {
	Houses: HouseLine,
	Apartments: BuildingApartment,
	Commercial: Storefront,
	Land: Mountains,
};
const TZ = "Africa/Kigali";
/** the date in Kigali, i days from today, as 2026-09-03 */
const ymd = (i: number) =>
	new Date(Date.now() + i * 864e5).toLocaleDateString("en-CA", { timeZone: TZ });
/** a visit time: day i from today at this hour, Kigali time (UTC+2, no summer time) */
const at = (i: number, hour: string) => new Date(`${ymd(i)}T${hour}:00+02:00`);
const dayPart = (i: number, o: Intl.DateTimeFormatOptions) =>
	at(i, "12:00").toLocaleDateString("en-GB", { timeZone: TZ, ...o });
/** "Thu 3 Sep at 11:00" */
export const visitText = (d: Date | string) => {
	const t = new Date(d);
	const day = t.toLocaleDateString("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" });
	const hour = t.toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
	return `${day.replace(",", "")} at ${hour}`;
};

/** what the home has, from what the owner told us */
function has(p: Home): [Icon, string][] {
	return [
		...(p.garden ? [[Tree, "Garden"] as [Icon, string]] : []),
		...(p.furnished ? [[Couch, "Furniture"] as [Icon, string]] : []),
		...(p.checked ? [[ShieldCheck, "Land title checked"] as [Icon, string]] : []),
	];
}

export function HomeDetail({ home: p }: { home: Home }) {
	const router = useRouter();
	const a = p.contact;
	const user = useStore((s) => s.user);
	const saved = (useSavedIds().data ?? []).includes(p.id);
	const myVisit = (useVisits().data ?? []).find(
		(v) =>
			v.homeId === p.id &&
			v.role === "visitor" &&
			(v.status === "requested" || v.status === "confirmed"),
	);
	const visit = myVisit ? visitText(myVisit.startsAt) : "";
	const talk = (useTalks().data ?? []).find((t) => t.homeId === p.id);
	const [phone, setPhone] = useState("");
	// count one view; the server counts each visitor once in 30 minutes
	useEffect(() => {
		void client.homes.track({ id: p.id, kind: "view" }).catch(() => {});
	}, [p.id]);
	const [photoParam, setPhoto] = useParam("photo");
	const [panel, setPanel] = useParam("open");
	const all = p.photos;
	const n = all.length;
	const ph =
		photoParam === ""
			? -1
			: Math.max(0, Math.min(Number(photoParam) || 0, n - 1));
	const isHome = p.beds > 0;
	const desc = p.description;
	const things = has(p);
	const facts: [Icon, string][] = [
		...(isHome ? [[Bed, `${p.beds} bedrooms`] as [Icon, string]] : []),
		...(p.baths
			? [
					[
						Bathtub,
						`${p.baths}${p.baths === 1 ? " bathroom" : " bathrooms"}`,
					] as [Icon, string],
				]
			: []),
		[Ruler, sizeText(p.m2)],
		[TYPE_ICON[p.type], TYPE_WORD[p.type]],
	];
	const related = useNearby(p.id).data ?? [];
	const back = `/homes/${p.id}`;
	const need = (fn: () => void) => () =>
		user ? fn() : needSignIn((h) => router.push(h), back);
	const write = need(() =>
		router.push(
			(talk
				? `/messages?t=${encodeURIComponent(talk.id)}`
				: `/messages?home=${encodeURIComponent(p.id)}`) as Route,
		),
	);
	const book = need(() => setPanel("visit"));
	const unbook = () => {
		if (myVisit) void store.cancelVisit(myVisit.id, `Visit cancelled. We told ${a.name}.`);
	};
	/** the phone number, asked from the server only when someone wants it (it is limited) */
	const number = async () => {
		if (phone) return phone;
		try {
			const c = await client.homes.contact({ id: p.id });
			setPhone(c.phone);
			return c.phone;
		} catch (e) {
			store.say(problem(e));
			return "";
		}
	};
	const whatsapp = async () => {
		const n = await number();
		if (!n) return;
		void client.homes.track({ id: p.id, kind: "whatsapp" }).catch(() => {});
		const text = `Hello, I saw ${p.title} on Imitungo Market: ${location.href}`;
		window.open(`https://wa.me/${n.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
	};
	const share = () => {
		const done = () => store.say("Link copied.");
		navigator.clipboard
			?.writeText(
				`Imitungo Market: ${p.title}, ${priceText(p)}, ${p.place}. ${location.href}`,
			)
			.then(done, done) ?? done();
	};

	return (
		<div className="page">
			<div className="w" style={{ paddingTop: 16 }}>
				<div className="w-dtop">
					<nav className="w-crumb" aria-label="Where you are">
						<Link
							className="k-crumb"
							href={searchHref({ deal: p.deal }) as Route}
						>
							{p.deal === "Rent" ? "Homes to rent" : "Homes for sale"}
						</Link>
						<CaretRight className="ic" size={14} />
						<Link
							className="k-crumb"
							href={searchHref({ deal: p.deal, text: district(p) }) as Route}
						>
							{district(p)}
						</Link>
						<CaretRight className="ic" size={14} />
						<span>{p.title}</span>
					</nav>
					<div className="k-row" style={{ gap: 4, flexWrap: "nowrap" }}>
						<button type="button" className="k-btn quiet sm" onClick={share}>
							<ShareNetwork className="ic" size={18} />
							Share
						</button>
						<button
							type="button"
							className={`k-btn quiet sm ${saved ? "saved" : ""}`}
							aria-pressed={saved}
							onClick={need(() =>
								void store.toggleSave(p.id, p.title, () => router.push("/saved")),
							)}
						>
							<Heart
								className="ic"
								size={18}
								weight={saved ? "fill" : "regular"}
							/>
							{saved ? "Saved" : "Save"}
						</button>
					</div>
				</div>
				<div className="w-mosaic">
					{all.slice(0, 5).map((x, i) => (
						<button
							key={x}
							type="button"
							className="k-pic"
							aria-label={`Open photo ${i + 1}`}
							onClick={() => setPhoto(String(i))}
						>
							<Fill
								name={x}
								alt=""
								sizes={i === 0 ? "(max-width: 920px) 100vw, 640px" : "320px"}
								priority={i === 0}
							/>
						</button>
					))}
					<button
						type="button"
						className="k-btn sec w-all"
						onClick={() => setPhoto("0")}
					>
						<SquaresFour className="ic" size={18} />
						{`See ${n} photos`}
					</button>
				</div>
				<div className="w-one">
					<button
						type="button"
						className="k-pic"
						aria-label="Open the photos"
						onClick={() => setPhoto("0")}
					>
						<Fill name={all[0]} alt={p.label} sizes="100vw" />
					</button>
					<span>{`See ${n} photos`}</span>
				</div>

				<div className="w-cols">
					<div>
						<h1 className="k-h1">{p.title}</h1>
						<p className="k-p">{p.place}</p>
						<div className="k-facts big">
							{facts.map(([I, v]) => (
								<span key={v}>
									<I className="ic" size={22} />
									{v}
								</span>
							))}
						</div>
						<section>
							<h2 className="k-h2">About this home</h2>
							{desc && <p className="t-body w-read">{desc}</p>}
							<p className="k-small" style={{ marginTop: 12 }}>
								{`Reference IM-${p.id.slice(0, 8).toUpperCase()}`}
							</p>
						</section>
						{things.length > 0 && (
							<section>
								<h2 className="k-h2">What it has</h2>
								<ul className="w-has">
									{things.map(([I, t]) => (
										<li key={t}>
											<I className="ic" size={22} />
											{t}
										</li>
									))}
								</ul>
							</section>
						)}
						<section>
							<h2 className="k-h2">Approximate location</h2>
							<div className="w-where-map">
								<SpotMap home={p} />
							</div>
						</section>
					</div>
					<aside className="w-side">
						<div className="w-price">
							{p.priceOnRequest ? "Price on request" : rwf(p.amount)}
							{!p.priceOnRequest && <small>{per(p)}</small>}
						</div>
						{!p.priceOnRequest && (
							<p className="k-small">
								{p.deal === "Rent" && p.deposit
									? `Deposit ${rwf(p.deposit)}. You pay ${rwf(p.amount + p.deposit)} to move in.`
									: p.m2
										? `${rwf(p.amount / p.m2)} for each m²`
										: ""}
								{p.was ? ` Was ${rwf(p.was)}.` : ""}
							</p>
						)}
						{visit ? (
							<div className="k-note good">
								<CalendarCheck className="ic" size={22} />
								<div>
									<b>{myVisit?.status === "confirmed" ? "Visit confirmed" : "Visit requested"}</b>
									{visit}
									<br />
									<button type="button" className="k-link" onClick={book}>
										Change
									</button>{" "}
									<button type="button" className="k-link" onClick={unbook}>
										Cancel
									</button>
								</div>
							</div>
						) : (
							<button type="button" className="k-btn big" onClick={book}>
								<CalendarBlank className="ic" size={20} />
								Book a visit
							</button>
						)}
						<button type="button" className="k-btn sec big" onClick={write}>
							<ChatCircleText className="ic" size={20} />
							Send a message
						</button>
						{a.slug ? (
							<Link className="w-who" href={`/agents/${a.slug}` as Route}>
								<span className="k-av">{initials(a.name)}</span>
								<span>
									<b>{a.name}</b>
									<small>{a.sub}</small>
								</span>
								<CaretRight className="ic" size={18} />
							</Link>
						) : (
							<div className="w-who">
								<span className="k-av">{initials(a.name)}</span>
								<span>
									<b>{a.name}</b>
									<small>{a.sub}</small>
								</span>
							</div>
						)}
						<div className="w-two">
							<button
								type="button"
								className="k-btn sec sm"
								onClick={async () => {
									if (phone) {
										void client.homes.track({ id: p.id, kind: "call" }).catch(() => {});
										window.location.href = `tel:${phone}`;
										return;
									}
									await number();
								}}
							>
								<Phone className="ic" size={18} />
								{phone || "Show number"}
							</button>
							<button
								type="button"
								className="k-btn sec sm"
								onClick={() => void whatsapp()}
							>
								<WhatsappLogo className="ic" size={18} />
								WhatsApp
							</button>
						</div>
						<p className="k-small w-safe">
							<ShieldCheck className="ic" size={18} />
							Visits are free. Never pay before you see the home and the papers.
						</p>
						<button
							type="button"
							className="k-chip w-report"
							onClick={() => setPanel("report")}
						>
							<Flag className="ic" size={18} />
							Report this home
						</button>
					</aside>
				</div>

				<section className="w-band">
					<div className="w-head">
						<div>
							<h2 className="k-h2 big">Similar homes</h2>
						</div>
					</div>
					<div className="k-cards">
						{related.map((x) => (
							<HomeCard key={x.id} home={x} />
						))}
					</div>
				</section>
			</div>
			<div className="w-stick">
				<div>
					<b className="t-title">{p.priceOnRequest ? "Price on request" : rwf(p.amount)}</b>
					<div className="k-small">
						{p.deal === "Rent" ? "a month" : sector(p)}
					</div>
				</div>
				{visit ? (
					<button type="button" className="k-btn" onClick={write}>
						Send a message
					</button>
				) : (
					<button type="button" className="k-btn" onClick={book}>
						Book a visit
					</button>
				)}
			</div>

			{ph >= 0 && (
				<Photos
					home={p}
					i={ph}
					go={(i) => setPhoto(String((i + n) % n))}
					close={() => setPhoto("")}
				/>
			)}
			{panel === "visit" && <BookVisit home={p} close={() => setPanel("")} />}
			{panel === "report" && <Report homeId={p.id} close={() => setPanel("")} />}
		</div>
	);
}

function Photos({
	home: p,
	i,
	go,
	close,
}: {
	home: Home;
	i: number;
	go: (i: number) => void;
	close: () => void;
}) {
	const n = p.photos.length;
	useEffect(() => {
		document.body.style.overflow = "hidden";
		const k = (e: KeyboardEvent) => {
			if (e.key === "Escape") close();
			if (e.key === "ArrowRight") go(i + 1);
			if (e.key === "ArrowLeft") go(i - 1);
		};
		document.addEventListener("keydown", k);
		return () => {
			document.body.style.overflow = "";
			document.removeEventListener("keydown", k);
		};
	}, [i, go, close]);
	const text = `${p.title}, photo ${i + 1} of ${n}`;
	return (
		<div className="w-view" role="dialog" aria-modal="true" aria-label="Photos">
			<div className="top">
				<span>{text}</span>
				<button
					type="button"
					className="k-ib"
					aria-label="Close"
					onClick={close}
				>
					<X className="ic" size={24} />
				</button>
			</div>
			<div className="mid">
				<button
					type="button"
					className="k-ib"
					aria-label="Photo before"
					onClick={() => go(i - 1)}
				>
					<CaretLeft className="ic" size={24} />
				</button>
				<div
					className="big"
					role="img"
					aria-label={text}
					style={{ backgroundImage: `url('${photo(p.photos[i])}')` }}
				/>
				<button
					type="button"
					className="k-ib"
					aria-label="Next photo"
					onClick={() => go(i + 1)}
				>
					<CaretRight className="ic" size={24} />
				</button>
			</div>
			<div className="row">
				{p.photos.map((x, k) => (
					<button
						key={x}
						type="button"
						className={`k-pic ${k === i ? "on" : ""}`}
						aria-label={`Photo ${k + 1}`}
						onClick={() => go(k)}
						style={{ backgroundImage: `url('${photo(x)}')` }}
					/>
				))}
			</div>
		</div>
	);
}

function BookVisit({ home: p, close }: { home: Home; close: () => void }) {
	const router = useRouter();
	const a = p.contact;
	const [d, setD] = useState(-1);
	const [hour, setHour] = useState("");
	const [err, setErr] = useState("");
	const [done, setDone] = useState("");
	const [busy, setBusy] = useState(false);
	const taken = useBusy(p.id, true).data ?? [];
	/** too soon (the server wants 30 minutes), or someone else's visit is confirmed then */
	const off = (i: number, h: string) => {
		const t = at(i, h).getTime();
		return t < Date.now() + 30 * 60_000 || taken.includes(t);
	};
	const send = async () => {
		if (d < 0) return setErr("Choose a day.");
		if (!hour) return setErr("Choose an hour.");
		setBusy(true);
		try {
			const v = await store.requestVisit(p.id, at(d, hour));
			setDone(visitText(v.startsAt));
		} catch (e) {
			setErr(problem(e));
		}
		setBusy(false);
	};
	return (
		<Dialog
			title={done ? "Your request was sent" : "Book a visit"}
			label="Book a visit"
			onClose={close}
			width={580}
		>
			{!done ? (
				<div className="w-stack">
					<div className="w-mini">
						<span
							className="k-pic"
							style={{ backgroundImage: `url('${photo(p.photos[0])}')` }}
						/>
						<div>
							<b className="t-title">{p.title}</b>
							<div className="k-small">{p.place}</div>
						</div>
					</div>
					<div>
						<span className="k-label">Day</span>
						<div className="w-days">
							{[0, 1, 2, 3, 4, 5, 6].map((i) => (
								<button
									key={i}
									type="button"
									aria-pressed={d === i}
									onClick={() => {
										setD(i);
										setHour("");
										setErr("");
									}}
								>
									{dayPart(i, { weekday: "short" })}
									<b>{dayPart(i, { day: "numeric" })}</b>
									{dayPart(i, { month: "short" })}
								</button>
							))}
						</div>
					</div>
					<div>
						<span className="k-label">Hour</span>
						<div className="w-hours">
							{HOURS.map((t, i) => (
								<button
									key={t}
									type="button"
									disabled={d >= 0 && off(d, t)}
									aria-pressed={hour === t}
									onClick={() => {
										setHour(t);
										setErr("");
									}}
								>
									{t}
								</button>
							))}
						</div>
					</div>
					{err && (
						<span className="k-err" role="alert" style={{ margin: 0 }}>
							{err}
						</span>
					)}
					<button type="button" className="k-btn big" disabled={busy} onClick={() => void send()}>
						Request this visit
					</button>
				</div>
			) : (
				<div
					className="w-stack"
					style={{ textAlign: "center", justifyItems: "center" }}
				>
					<span className="k-ring big">
						<CalendarCheck className="ic" size={28} />
					</span>
					<p className="k-p">
						<b style={{ color: "var(--ink)" }}>{done}</b>
						<br />
						{`${a.name} will confirm or suggest another time.`}
					</p>
					<div className="k-row" style={{ justifyContent: "center" }}>
						<button
							type="button"
							className="k-btn"
							onClick={() => router.push("/dashboard/visits" as Route)}
						>
							See your visits
						</button>
						<button type="button" className="k-btn sec" onClick={close}>
							Keep looking
						</button>
					</div>
				</div>
			)}
		</Dialog>
	);
}

/* the reasons in the API's words, in the order of WHY */
const WHY_KEY = ["different_home", "money_first", "gone", "wrong_details", "other"] as const;

function Report({ homeId, close }: { homeId: string; close: () => void }) {
	const [why, setWhy] = useState("");
	const [text, setText] = useState("");
	const [err, setErr] = useState("");
	const [busy, setBusy] = useState(false);
	const send = async () => {
		const reason = WHY_KEY[WHY.indexOf(why)];
		if (!reason) return setErr("Choose what is wrong.");
		setBusy(true);
		try {
			await client.reports.home({ homeId, reason, details: text });
			close();
			store.say("Thank you. Our team will look at it.");
		} catch (e) {
			setErr(problem(e));
			setBusy(false);
		}
	};
	return (
		<Dialog
			title="What is wrong with this home?"
			label="Report this home"
			onClose={close}
			width={520}
		>
			<div className="w-stack">
				<div className="k-box">
					{WHY.map((t) => (
						<label key={t} className="kd-pick">
							<input
								type="radio"
								name="why"
								className="k-check round"
								checked={why === t}
								onChange={() => {
									setWhy(t);
									setErr("");
								}}
							/>
							<span>{t}</span>
						</label>
					))}
				</div>
				<label>
					<span className="k-label">Tell us more (optional)</span>
					<textarea
						className="k-input"
						rows={3}
						value={text}
						maxLength={1000}
						onChange={(e) => setText(e.target.value)}
					/>
				</label>
				{err && (
					<span className="k-err" role="alert" style={{ margin: 0 }}>
						{err}
					</span>
				)}
				<p className="k-small">The owner or agent does not see who sent the report.</p>
				<button type="button" className="k-btn" disabled={busy} onClick={send}>
					{busy ? "Sending…" : "Send report"}
				</button>
			</div>
		</Dialog>
	);
}
