"use client";
import { Bed, CaretRight, Heart, Plus, Ruler } from "@phosphor-icons/react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { publicToDash } from "@/data/dash-data";
import { dash } from "@/data/dash-store";
import type { DashHome } from "@/data/dash-types";
import { photo } from "@/data/format";
import { useMatches, useNewHomes, useSearches } from "@/data/hooks";
import { client } from "@/utils/orpc";
import { dayName, HREF, type Todo, tagOf, useMine } from "../mine";

export function Overview() {
	const m = useMine();
	const router = useRouter();
	const [all, setAll] = useState(false);
	const todo = all ? m.todo : m.todo.slice(0, 5);
	const go = (t: Todo) => (t.href ? router.push(t.href) : t.run?.());
	// new homes for the person's saved searches; with none saved, the newest homes on the site
	const hasSearches = !!useSearches().data?.length;
	const matches = useMatches().data ?? [];
	const newest = useNewHomes(3).data ?? [];
	const fresh = hasSearches ? matches.slice(0, 3) : newest;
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
				<Views />
			)}
			{m.isBuyer && fresh.length > 0 && (
				<section className="kd-sec">
					<h2 className="k-h2">{hasSearches ? "New for your searches" : "New on Imitungo Market"}</h2>
					<div className="kd-cards">
						{fresh.map(publicToDash).map((l) => (
							<DashCard key={l.id} l={l} />
						))}
					</div>
				</section>
			)}
		</div>
	);
}

/* a new home goes through the website form, which also puts the pin on the map */
export function AddHome() {
	return (
		<Link className="k-btn" href="/list-your-home">
			<Plus className="ic" size={20} />
			Add a home
		</Link>
	);
}

const shortDay = (ymd: string) =>
	new Date(`${ymd}T12:00:00+02:00`).toLocaleDateString("en-GB", {
		timeZone: "Africa/Kigali",
		day: "numeric",
		month: "short",
	});

/* one chart: views of my homes on each of the last 14 days; straight lines, a square point on each day */
function Views() {
	const q = useQuery({ queryKey: ["my-views"], queryFn: () => client.myHomes.views() });
	const days = q.data ?? [];
	const data = days.map((d) => d.n);
	if (data.length < 2) return null;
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
							{i === 13 ? "Today" : shortDay(days[i]?.day ?? "")}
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
	const href = `/homes/${l.id}` as Route;
	return (
		// biome-ignore lint/a11y/useKeyWithClickEvents: the name inside is the link for keyboards
		<article className="k-card" onClick={() => router.push(href)}>
			<div
				role="img"
				aria-label={l.title}
				className="k-pic"
				style={{ backgroundImage: l.cover ? `url('${photo(l.cover, 800)}')` : undefined }}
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


