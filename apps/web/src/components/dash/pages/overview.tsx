"use client";
import { Bed, CaretRight, Heart, Plus, Ruler } from "@phosphor-icons/react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { dash } from "@/data/dash-store";
import type { DashHome } from "@/data/dash-types";
import { photo } from "@/data/format";
import { IMG } from "@/data/sample/dashboard";
import { HOMES } from "@/data/sample/homes";
import { dayName, HREF, type Todo, tagOf, useMine } from "../mine";

export function Overview() {
	const m = useMine();
	const router = useRouter();
	const [all, setAll] = useState(false);
	const todo = all ? m.todo : m.todo.slice(0, 5);
	const go = (t: Todo) => (t.href ? router.push(t.href) : t.run?.());
	return (
		<div>
			<div className="kd-head">
				<h1 className="k-h1">Overview</h1>
				{(m.isOwner || m.isAgent) && <AddHome />}
			</div>
			<div className={m.upcoming.length ? "kd-two" : ""}>
				<section className="kd-card">
					<h2 className="k-h2">To do</h2>
					{m.todo.length ? (
						<div className="kd-rows">
							{todo.map((t) => (
								<button key={t.t} type="button" onClick={() => go(t)}>
									<span>
										<b>{t.t}</b>
										<small>{t.d}</small>
									</span>
									<CaretRight className="ic" size={20} />
								</button>
							))}
							{!all && m.todo.length > 5 && (
								<button
									type="button"
									className="more"
									onClick={() => setAll(true)}
								>
									Show more
								</button>
							)}
						</div>
					) : (
						<p className="k-p" style={{ padding: "8px 0" }}>
							Nothing is waiting for you.
						</p>
					)}
				</section>
				{m.upcoming.length > 0 && (
					<section className="kd-card">
						<h2 className="k-h2">Next visits</h2>
						<div className="kd-rows">
							{m.upcoming.slice(0, 3).map((v) => (
								<button
									key={v.id}
									type="button"
									onClick={() =>
										router.push(m.isAgency ? HREF.leads : HREF.visits)
									}
								>
									<span>
										<b>{m.title(v.home)}</b>
										<small>
											{dayName(v.day).s} {v.time},{" "}
											{m.isBuyer ? v.host : v.buyer}
										</small>
									</span>
									{v.status === "Requested" && (
										<span className={tagOf(v.status)}>{v.status}</span>
									)}
									<CaretRight className="ic" size={20} />
								</button>
							))}
						</div>
					</section>
				)}
			</div>
			{!m.isBuyer && m.live.length > 0 && (
				<Views total={m.views} seed={m.role.length} />
			)}
			{m.isBuyer && (
				<section className="kd-sec">
					<h2 className="k-h2">New homes that match your searches</h2>
					<div className="kd-cards">
						{[10, 5, 3]
							.map((i) => m.home(i))
							.filter((l): l is DashHome => l?.status === "Live")
							.map((l) => (
								<DashCard key={l.id} l={l} />
							))}
					</div>
				</section>
			)}
		</div>
	);
}

export function AddHome() {
	return (
		<button
			type="button"
			className="k-btn"
			onClick={() => dash.open({ k: "edit", home: { id: 0 } })}
		>
			<Plus className="ic" size={20} />
			Add a home
		</button>
	);
}

/* sample views for the last 14 days, as the design makes them; at integration they come from the API */
const wave = (seed: number, base: number) =>
	Array.from({ length: 14 }, (_, i) =>
		Math.max(
			1,
			Math.round(
				base *
					(0.7 +
						0.035 * i +
						0.2 * Math.sin(seed + i * 1.7) +
						0.1 * Math.cos(seed * 3 + i * 2.6)),
			),
		),
	);

/* one chart: straight lines between the days, a square point on each day */
function Views({ total, seed }: { total: number; seed: number }) {
	const data = wave(seed, Math.max(6, total / 30));
	const top = Math.ceil(Math.max(...data) / 40) * 40 || 40;
	const X = (i: number) => 44 + (i * 904) / (data.length - 1);
	const Y = (v: number) => 172 - (v / top) * 156;
	const pts = data.map((v, i) => `${X(i).toFixed(1)} ${Y(v).toFixed(1)}`);
	const grid = [0, 0.5, 1].map((f) => top * f);
	return (
		<section className="kd-card kd-sec">
			<div className="kd-sech">
				<h2 className="k-h2">Views in the last 14 days</h2>
				<b className="t-num">
					{data.reduce((a, b) => a + b, 0).toLocaleString("en-US")}
				</b>
			</div>
			<div
				className="kd-chart"
				role="img"
				aria-label={`Views for each of the last 14 days: ${data.join(", ")}`}
			>
				<div style={{ position: "relative" }}>
					<svg
						viewBox="0 0 960 180"
						preserveAspectRatio="none"
						aria-hidden="true"
					>
						{grid.map((g) => (
							<line
								key={g}
								className="g"
								x1="36"
								x2="952"
								y1={Y(g)}
								y2={Y(g)}
							/>
						))}
						<path className="l" d={`M${pts.join("L")}`} />
						<path className="p" d={pts.map((p) => `M${p}h.01`).join("")} />
					</svg>
					{grid.map((g) => (
						<span
							key={g}
							className="y"
							style={{ top: `${(Y(g) / 1.8).toFixed(1)}%` }}
						>
							{g}
						</span>
					))}
				</div>
				<div className="xs">
					{[0, 3, 6, 9, 13].map((i) => (
						<span key={i} style={{ left: `${(X(i) / 9.6).toFixed(1)}%` }}>
							{i === 13 ? "Today" : `${20 + i} Aug`}
						</span>
					))}
				</div>
			</div>
		</section>
	);
}

/* the home card inside the dashboard: same look as the website card */
export function DashCard({
	l,
	note,
	children,
}: {
	l: DashHome;
	note?: string;
	children?: React.ReactNode;
}) {
	const m = useMine();
	const router = useRouter();
	const on = m.s.saved.includes(l.id);
	const href = websiteHref(l.title);
	return (
		// biome-ignore lint/a11y/useKeyWithClickEvents: the name inside is the link for keyboards
		<article className="k-card" onClick={() => router.push(href)}>
			<div
				role="img"
				aria-label={l.title}
				className="k-pic"
				style={{ backgroundImage: `url('${photo(IMG[l.id] ?? "modern")}')` }}
			>
				{note && <span className="k-tag on">{note}</span>}
				<button
					type="button"
					className={`k-heart ${on ? "on" : ""}`}
					aria-label={`${on ? "Remove" : "Save"} ${l.title}`}
					onClick={(e) => {
						e.stopPropagation();
						dash.toggleSave(l);
					}}
				>
					<Heart className="ic" size={20} weight={on ? "fill" : "regular"} />
				</button>
			</div>
			<div className="p">
				Rwf {l.price.toLocaleString("en-US")}
				{l.deal === "Rent" && <small> a month</small>}
			</div>
			<Link className="n" href={href} onClick={(e) => e.stopPropagation()}>
				{l.title}
			</Link>
			<div className="k-small">
				{l.sector}, {l.district}
			</div>
			<div className="k-facts">
				{l.beds > 0 && (
					<span role="img" aria-label={`${l.beds} bedrooms`}>
						<Bed className="ic" size={18} />
						{l.beds}
					</span>
				)}
				<span role="img" aria-label={`Size ${l.size} m²`}>
					<Ruler className="ic" size={18} />
					{l.size} m²
				</span>
			</div>
			{children}
		</article>
	);
}

/* The sample dashboard and website have different home lists; a home with the same title opens its page.
   TODO(integration): both read the same homes, then this is /homes/[id]. */
function websiteHref(title: string): Route {
	const h = HOMES.find((x) => x.title === title);
	return (h ? `/homes/${h.id}` : "/search") as Route;
}
