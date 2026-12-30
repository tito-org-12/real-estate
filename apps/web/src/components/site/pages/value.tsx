"use client";
/* "What is a home worth?" from the homes for sale on Imitungo Market: the median price for each m² of
   the same kind of home in the sector (or the district), times the size. With too few homes it says
   so instead of guessing (packages/api/src/routers/value.ts). */
import { useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { HomeCard } from "@/components/im/home-card";
import { homeFromApi } from "@/data/from-api";
import { rwf } from "@/data/format";
import { useOwnerRequest } from "@/data/hooks";
import { store } from "@/data/store";
import { useKept } from "@/lib/use-kept";
import { client, problem } from "@/utils/orpc";

type Kind = "House" | "Apartment" | "Commercial" | "Land";
const KIND_KEY = { House: "house", Apartment: "apartment", Commercial: "commercial", Land: "land" } as const;
const START = { district: "", sector: "", type: "House" as Kind, size: 220, beds: 3 };

/** the sectors with homes for sale, the busiest first */
const useSalePlaces = () =>
	useQuery({
		queryKey: ["places-sale"],
		staleTime: 5 * 60_000,
		queryFn: async () => (await client.homes.places({ deal: "sale" })).sectors,
	});

/** v, once it has stopped changing for a moment (the sliders move many times a second). Compared
    as text, so a new object with the same values is no change */
function useSettled<T>(v: T, ms = 400): T {
	const text = JSON.stringify(v);
	const [s, setS] = useState(text);
	useEffect(() => {
		const t = setTimeout(() => setS(text), ms);
		return () => clearTimeout(t);
	}, [text, ms]);
	return JSON.parse(s) as T;
}

export function Value() {
	const router = useRouter();
	const ownerSent = !!useOwnerRequest().data;
	const [c, setC] = useKept("im-value", START);
	const places = useSalePlaces().data ?? [];
	// the first visit starts in the place with the most homes for sale
	const first = places[0];
	const where = c.district ? c : first ? { ...c, district: first.district, sector: first.name } : c;
	const rooms = c.type === "House" || c.type === "Apartment";
	const ask = useSettled({ district: where.district, sector: where.sector, type: KIND_KEY[c.type], size: c.size });
	const est = useQuery({
		queryKey: ["value", ask],
		enabled: !!ask.district,
		placeholderData: (prev) => prev,
		queryFn: () => client.value.estimate(ask),
	});
	const e = est.data;
	const same = e?.enough ? e.homes.map(homeFromApi) : [];
	const list = () => {
		const kept = JSON.parse(sessionStorage.getItem("im-list-your-home") ?? "{}");
		sessionStorage.setItem(
			"im-list-your-home",
			JSON.stringify({
				...kept,
				price: e?.enough ? String(e.mid) : "",
				type: c.type,
				size: String(c.size),
				beds: rooms ? String(c.beds) : "",
			}),
		);
		router.push("/list-your-home?step=2");
		store.say(e?.enough ? "We copied the size and the middle price into your form." : "We copied the size into your form.");
	};
	const big = c.type === "Land";
	return (
		<div className="page">
			<div className="w w-form">
				<div>
					<h1 className="k-h1">What is a home worth?</h1>
					<p className="k-p" style={{ margin: "8px 0 var(--title)" }}>
						From the homes for sale on Imitungo Market. This is a guide, not an official valuation.
					</p>
					<div className="k-grid2">
						<label>
							<span className="k-label">Where</span>
							<select
								className="k-input"
								value={`${where.sector}|${where.district}`}
								onChange={(x) => {
									const [sector = "", district = ""] = x.target.value.split("|");
									setC({ ...c, sector, district });
								}}
							>
								{!places.length && <option value="|">No homes for sale yet</option>}
								{places.map((p) => (
									<option key={`${p.name}|${p.district}`} value={`${p.name}|${p.district}`}>
										{p.name}, {p.district}
									</option>
								))}
							</select>
						</label>
						<label>
							<span className="k-label">Type</span>
							<select
								className="k-input"
								value={c.type}
								onChange={(x) => {
									const type = x.target.value as Kind;
									setC({ ...c, type, size: type === "Land" ? Math.max(c.size, 300) : Math.min(c.size, 600) });
								}}
							>
								{(["House", "Apartment", "Commercial", "Land"] as const).map((v) => (
									<option key={v}>{v}</option>
								))}
							</select>
						</label>
						<label className="k-wide">
							<span className="k-label w-split-l">
								Size<b>{`${c.size} m²`}</b>
							</span>
							<input
								className="k-range"
								type="range"
								min={big ? 100 : 40}
								max={big ? 5000 : 600}
								step={big ? 50 : 10}
								value={c.size}
								onChange={(x) => setC({ ...c, size: Number(x.target.value) })}
							/>
						</label>
						{rooms && (
							<label className="k-wide">
								<span className="k-label w-split-l">
									Bedrooms<b>{c.beds}</b>
								</span>
								<input
									className="k-range"
									type="range"
									min={1}
									max={8}
									step={1}
									value={c.beds}
									onChange={(x) => setC({ ...c, beds: Number(x.target.value) })}
								/>
								<span className="k-small">Copied into your form; the price follows the size.</span>
							</label>
						)}
					</div>
				</div>
				<aside>
					<div className="kd-card" aria-live="polite">
						{est.isError ? (
							<p className="k-p">{problem(est.error)}</p>
						) : !e ? (
							<p className="k-p">{places.length ? "Working it out…" : "No homes are for sale yet, so we cannot estimate."}</p>
						) : e.enough ? (
							<>
								<p className="k-small">Price range</p>
								<div className="w-price">{rwf(e.low)}</div>
								<p className="k-p">{`to ${rwf(e.high)}`}</p>
								<p className="k-small" style={{ marginTop: 16 }}>{`Middle price ${rwf(e.mid)}`}</p>
								<p className="k-small" style={{ marginTop: 8 }}>
									From {e.count} {c.type.toLowerCase()} homes for sale in {e.area === "sector" ? where.sector : where.district}, about{" "}
									{rwf(e.perM2)} for each m².
								</p>
							</>
						) : (
							<>
								<p className="k-h3">Not enough homes to estimate</p>
								<p className="k-p" style={{ marginTop: 8 }}>
									We need at least {e.need} {c.type.toLowerCase()} homes for sale in {where.district}; there{" "}
									{e.count === 1 ? "is 1" : `are ${e.count}`}. An agent can tell you more.
								</p>
							</>
						)}
					</div>
					<button type="button" className="k-btn big" onClick={list}>
						List your home
					</button>
					<Link className="k-btn sec big" href={(ownerSent ? "/ask-an-agent/request" : "/ask-an-agent") as Route}>
						{ownerSent ? "See my request" : "Ask an agent"}
					</Link>
				</aside>
			</div>
			{same.length > 0 && (
				<section className="w w-band">
					<div className="w-head">
						<div>
							<h2 className="k-h2 big">Similar homes for sale</h2>
						</div>
					</div>
					<div className="k-cards">
						{same.map((p) => (
							<HomeCard key={p.id} home={p} />
						))}
					</div>
				</section>
			)}
		</div>
	);
}
