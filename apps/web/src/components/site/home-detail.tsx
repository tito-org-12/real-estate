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
import { agentOf } from "@/data/hooks";
import { agentSlug } from "@/data/sample/agents";
import { DAY0, HOURS, WEEKDAY, WHY } from "@/data/sample/help";
import { HOMES } from "@/data/sample/homes";
import { store, useStore } from "@/data/store";
import type { Home, HomeType } from "@/data/types";
import { searchHref, useParam } from "@/lib/link-state";
import { SpotMap } from "./area-map";

const TYPE_ICON: Record<HomeType, Icon> = {
	Houses: HouseLine,
	Apartments: BuildingApartment,
	Commercial: Storefront,
	Land: Mountains,
};
/* sample words for some homes; the others get a plain sentence */
const DESC: Record<number, string> = {
	1: "The house sits on the hillside above the valley. The living room, dining room and kitchen open onto one long covered terrace. The staff house, double garage and water tank are behind the main house.",
	3: "A quiet house a short walk from the lake, with a covered porch and a garden that goes down to the road.",
	11: "All the rooms open onto an inner garden, so the house stays cool in the day. There is space for three cars.",
	13: "A bright furnished flat on the third floor. The balcony looks over the trees, and the building has its own guard.",
};

const day = (i: number) => {
	const t = new Date(DAY0);
	t.setDate(t.getDate() + i);
	return t;
};
const nice = (i: number) =>
	`${WEEKDAY[day(i).getDay()]} ${day(i).getDate()} Sep`;

function has(p: Home): [Icon, string][] {
	if (p.type === "Land")
		return [
			[RoadHorizon, "Road to the plot"],
			[Lightning, "Power nearby"],
			[Drop, "Water nearby"],
		];
	if (p.id === 1)
		return [
			[Tree, "Garden"],
			[Drop, "Water tank"],
			[Lightning, "Generator"],
			[House, "Staff house"],
			[Car, "Double garage"],
			[WifiHigh, "Fibre internet"],
			[ShieldCheck, "Guard, day and night"],
		];
	return [
		[Drop, "Water tank"],
		[Car, "Parking"],
		[WifiHigh, "Fibre internet"],
		...(p.garden ? [[Tree, "Garden"] as [Icon, string]] : []),
		...(p.furnished ? [[Couch, "Furniture"] as [Icon, string]] : []),
	];
}

export function HomeDetail({ home: p }: { home: Home }) {
	const router = useRouter();
	const a = agentOf(p);
	const user = useStore((s) => s.user);
	const saved = useStore((s) => s.saved.includes(p.id));
	const visit = useStore((s) => s.visits[p.id] ?? "");
	const [shown, setShown] = useState(false);
	const [photoParam, setPhoto] = useParam("photo");
	const [panel, setPanel] = useParam("open");
	const all = p.photos;
	const n = all.length;
	const ph =
		photoParam === ""
			? -1
			: Math.max(0, Math.min(Number(photoParam) || 0, n - 1));
	const isHome = p.beds > 0;
	const ask = a.name.split(" ")[0];
	const desc =
		DESC[p.id] ??
		`${isHome ? `${p.beds}-bedroom ${p.type === "Houses" ? "house" : "apartment"}` : p.type === "Land" ? "Plot of land" : "Commercial space"} in ${p.place}${p.furnished ? ", ready to move in with furniture" : ""}. ${p.deal === "Rent" ? `Ask ${ask} what the rent includes.` : `Ask ${ask} to see the papers and to book a visit.`}`;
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
	const related = HOMES.filter((x) => x.id !== p.id && x.deal === p.deal)
		.sort(
			(x, y) =>
				Number(y.type === p.type) - Number(x.type === p.type) ||
				Math.abs(x.amount - p.amount) - Math.abs(y.amount - p.amount),
		)
		.slice(0, 4);
	const back = `/homes/${p.id}`;
	const need = (fn: () => void) => () =>
		user ? fn() : needSignIn((h) => router.push(h), back);
	const write = need(() => {
		const id = store.threadWith(a.name, a.agency, p.title);
		router.push(`/messages?t=${encodeURIComponent(id)}` as Route);
	});
	const book = need(() => setPanel("visit"));
	const unbook = () => {
		const before = store.get().visits;
		store.cancelVisit(p.id);
		store.say(`Visit cancelled. We told ${a.name}.`, "Undo", () =>
			store.restoreVisits(before),
		);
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
								store.toggleSave(p.id, p.title, () => router.push("/saved")),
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
							<p className="t-body w-read">{desc}</p>
							<p className="k-small" style={{ marginTop: 12 }}>
								{`Reference IM-${1000 + p.id}`}
							</p>
						</section>
						<section>
							<h2 className="k-h2">What it has</h2>
							<ul className="w-has">
								{has(p).map(([I, t]) => (
									<li key={t}>
										<I className="ic" size={22} />
										{t}
									</li>
								))}
							</ul>
						</section>
						<section>
							<h2 className="k-h2">Approximate location</h2>
							<div className="w-where-map">
								<SpotMap home={p} />
							</div>
						</section>
					</div>
					<aside className="w-side">
						<div className="w-price">
							{rwf(p.amount)}
							<small>{per(p)}</small>
						</div>
						<p className="k-small">
							{p.deal === "Rent" && p.deposit
								? `Deposit ${rwf(p.deposit)}. You pay ${rwf(p.amount + p.deposit)} to move in.`
								: `${rwf(p.amount / p.m2)} for each m²`}
						</p>
						{visit ? (
							<div className="k-note good">
								<CalendarCheck className="ic" size={22} />
								<div>
									<b>Visit requested</b>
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
						<Link
							className="w-who"
							href={`/agents/${agentSlug(a.name)}` as Route}
						>
							<span className="k-av">{initials(a.name)}</span>
							<span>
								<b>{a.name}</b>
								<small>{a.agency}</small>
							</span>
							<CaretRight className="ic" size={18} />
						</Link>
						<div className="w-two">
							<button
								type="button"
								className="k-btn sec sm"
								onClick={() => {
									if (shown) store.say(`On a phone, this calls ${a.name}.`);
									setShown(true);
								}}
							>
								<Phone className="ic" size={18} />
								{shown ? a.phone : "Show number"}
							</button>
							<button
								type="button"
								className="k-btn sec sm"
								onClick={() =>
									store.say(
										`On the live website, this opens WhatsApp with a message about ${p.title}.`,
									)
								}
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
					<b className="t-title">{rwf(p.amount)}</b>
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
			{panel === "report" && <Report close={() => setPanel("")} />}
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
	const a = agentOf(p);
	const [d, setD] = useState(-1);
	const [hour, setHour] = useState("");
	const [err, setErr] = useState("");
	const [done, setDone] = useState("");
	const send = () => {
		if (d < 0) return setErr("Choose a day.");
		if (!hour) return setErr("Choose an hour.");
		const when = `${nice(d)} at ${hour}`;
		const id = store.threadWith(a.name, a.agency, p.title);
		store.bookVisit(
			p.id,
			when,
			id,
			`Hello, I would like to visit ${p.title} on ${when}.`,
		);
		setDone(when);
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
									{WEEKDAY[day(i).getDay()]}
									<b>{day(i).getDate()}</b>
									Sep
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
									disabled={d >= 0 && (i * 3 + d * 5 + p.id) % 7 < 2}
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
					<button type="button" className="k-btn big" onClick={send}>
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
							onClick={() =>
								router.push(
									`/messages?t=${encodeURIComponent(store.threadWith(a.name, a.agency, p.title))}` as Route,
								)
							}
						>
							See the message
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

function Report({ close }: { close: () => void }) {
	const [why, setWhy] = useState("");
	const [text, setText] = useState("");
	const [err, setErr] = useState("");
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
						onChange={(e) => setText(e.target.value)}
					/>
				</label>
				{err && (
					<span className="k-err" role="alert" style={{ margin: 0 }}>
						{err}
					</span>
				)}
				<p className="k-small">The agent does not see who sent the report.</p>
				<button
					type="button"
					className="k-btn"
					onClick={() => {
						if (!why) return setErr("Choose what is wrong.");
						close();
						store.say("Thank you. Our team will look at it.");
					}}
				>
					Send report
				</button>
			</div>
		</Dialog>
	);
}
