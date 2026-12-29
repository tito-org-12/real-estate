"use client";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HomeCard } from "@/components/im/home-card";
import { rwf, TYPE_WORD } from "@/data/format";
import { HOMES } from "@/data/sample/homes";
import { store, useStore } from "@/data/store";
import { useKept } from "@/lib/use-kept";

type Kind = "House" | "Apartment" | "Commercial" | "Land";
const START = {
	loc: "Kigali, Nyarutarama",
	type: "House" as Kind,
	size: 220,
	beds: 3,
	cond: "Good",
};
/* Sample rates, Rwf for each m². Not real numbers: replace with rates the owner can stand behind. */
const BASE: Record<string, number> = {
	"Kigali, Nyarutarama": 3000000,
	"Kigali, Kacyiru": 2500000,
	"Kigali, Kimihurura": 2800000,
};
const TYPE_RATE: Record<Kind, number> = {
	House: 1,
	Apartment: 0.92,
	Commercial: 1.15,
	Land: 0.35,
};
const COND: Record<string, number> = { Fair: 0.86, Good: 1, Excellent: 1.14 };
const million = (n: number) => Math.round(n / 1e6) * 1e6;

export function Value() {
	const router = useRouter();
	const ownerSent = useStore((s) => !!s.ownerSent);
	const [c, setC] = useKept("im-value", START);
	const rooms = c.type === "House" || c.type === "Apartment";
	// bedrooms only count where people can set them (the design added them for land too)
	const mid =
		(BASE[c.loc] ?? 2100000) *
			TYPE_RATE[c.type] *
			(c.type === "Land" ? 1 : COND[c.cond]) *
			c.size +
		(rooms ? c.beds * 9000000 : 0);
	const same = HOMES.filter(
		(p) => p.deal === "Buy" && TYPE_WORD[p.type] === c.type,
	).slice(0, 4);
	const list = () => {
		const kept = JSON.parse(
			sessionStorage.getItem("im-list-your-home") ?? "{}",
		);
		sessionStorage.setItem(
			"im-list-your-home",
			JSON.stringify({
				...kept,
				price: million(mid) ? String(million(mid)) : "",
				type: c.type,
				size: String(c.size),
				beds: rooms ? String(c.beds) : "",
			}),
		);
		router.push("/list-your-home?step=2");
		store.say("We copied the size and the middle price into your form.");
	};
	return (
		<div className="page">
			<div className="w w-form">
				<div>
					<h1 className="k-h1">What is a home worth?</h1>
					<p className="k-p" style={{ margin: "8px 0 var(--title)" }}>
						This is a guide, not an official valuation.
					</p>
					<div className="k-grid2">
						<label>
							<span className="k-label">Where</span>
							<select
								className="k-input"
								value={c.loc}
								onChange={(e) => setC({ ...c, loc: e.target.value })}
							>
								<option>Kigali, Nyarutarama</option>
								<option>Kigali, Kacyiru</option>
								<option>Kigali, Kimihurura</option>
							</select>
						</label>
						<label>
							<span className="k-label">Type</span>
							<select
								className="k-input"
								value={c.type}
								onChange={(e) => setC({ ...c, type: e.target.value as Kind })}
							>
								{(["House", "Apartment", "Commercial", "Land"] as const).map(
									(v) => (
										<option key={v}>{v}</option>
									),
								)}
							</select>
						</label>
						<label className="k-wide">
							<span className="k-label w-split-l">
								Size<b>{`${c.size} m²`}</b>
							</span>
							<input
								className="k-range"
								type="range"
								min={40}
								max={600}
								step={10}
								value={c.size}
								onChange={(e) => setC({ ...c, size: Number(e.target.value) })}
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
									onChange={(e) => setC({ ...c, beds: Number(e.target.value) })}
								/>
							</label>
						)}
						{c.type !== "Land" && (
							<div className="k-wide">
								<span className="k-label">Condition</span>
								{/* biome-ignore lint/a11y/useSemanticElements: the design's segmented control and map; a fieldset adds a border and padding the design CSS does not reset */}
								<div className="k-segs" role="group" aria-label="Condition">
									{["Fair", "Good", "Excellent"].map((v) => (
										<button
											key={v}
											type="button"
											className={`k-seg ${c.cond === v ? "on" : ""}`}
											aria-pressed={c.cond === v}
											onClick={() => setC({ ...c, cond: v })}
										>
											{v}
										</button>
									))}
								</div>
							</div>
						)}
					</div>
				</div>
				<aside>
					<div className="kd-card">
						<p className="k-small">Price range</p>
						<div className="w-price">{rwf(million(mid * 0.91))}</div>
						<p className="k-p">{`to ${rwf(million(mid * 1.09))}`}</p>
						<p
							className="k-small"
							style={{ marginTop: 16 }}
						>{`Middle price ${rwf(million(mid))}`}</p>
					</div>
					<button type="button" className="k-btn big" onClick={list}>
						List your home
					</button>
					<Link
						className="k-btn sec big"
						href={
							(ownerSent ? "/ask-an-agent/request" : "/ask-an-agent") as Route
						}
					>
						{ownerSent ? "See my request" : "Ask an agent"}
					</Link>
				</aside>
			</div>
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
		</div>
	);
}
