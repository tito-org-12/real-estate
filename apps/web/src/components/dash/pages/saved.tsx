"use client";
import Link from "next/link";
import { dash } from "@/data/dash-store";
import type { DashHome } from "@/data/dash-types";
import { priceOf, useMine } from "../mine";
import { DashCard } from "./overview";

const rwf = (n: number) => `Rwf ${n.toLocaleString("en-US")}`;
const ROWS: [string, (l: DashHome) => string][] = [
	["Price", priceOf],
	["Deposit", (l) => (l.deposit ? rwf(l.deposit) : "Not needed")],
	["Where", (l) => `${l.sector}, ${l.district}`],
	["Type", (l) => l.type],
	["Bedrooms", (l) => String(l.beds || "None")],
	["Size", (l) => `${l.size} m²`],
	[
		"Price per m²",
		(l) =>
			rwf(Math.round(l.price / l.size)) + (l.deal === "Rent" ? " a month" : ""),
	],
	["Furnished", (l) => (l.furnished ? "Yes" : "No")],
	["Land title", (l) => (l.checked ? "Checked" : "Not checked yet")],
];

export function SavedHomes() {
	const m = useMine();
	const homes = m.s.saved.map(m.home).filter((l): l is DashHome => !!l);
	const cmp = m.s.compare.map(m.home).filter((l): l is DashHome => !!l);
	return (
		<div>
			<div className="kd-head">
				<div>
					<h1 className="k-h1">Saved homes</h1>
				</div>
			</div>
			{cmp.length > 1 && (
				<section style={{ marginBottom: 40 }}>
					<div className="kd-sech">
						<h2 className="k-h2">Compare</h2>
						<button
							type="button"
							className="k-link"
							onClick={() => dash.set({ compare: [] })}
						>
							Clear
						</button>
					</div>
					<div className="kd-cmp">
						<table>
							<thead>
								<tr>
									<th />
									{cmp.map((l) => (
										<th key={l.id} scope="col">
											{l.title}
										</th>
									))}
								</tr>
							</thead>
							<tbody>
								{ROWS.map(([k, f]) => (
									<tr key={k}>
										<th scope="row">{k}</th>
										{cmp.map((l) => (
											<td key={l.id}>{f(l)}</td>
										))}
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</section>
			)}
			{homes.length ? (
				<div className="kd-cards">
					{homes.map((l) => {
						const on = m.s.compare.includes(l.id);
						return (
							<DashCard
								key={l.id}
								l={l}
								note={
									l.status !== "Live"
										? "No longer available"
										: l.was
											? "Price dropped"
											: ""
								}
							>
								{/* biome-ignore lint/a11y/useKeyWithClickEvents: only stops the card click; the controls inside take the keys */}
								{/* biome-ignore lint/a11y/noStaticElementInteractions: see above */}
								<div
									className="k-row"
									style={{ marginTop: 12, justifyContent: "space-between" }}
									onClick={(e) => e.stopPropagation()}
								>
									{l.status === "Live" && (
										<button
											type="button"
											className="k-btn sec sm"
											onClick={() =>
												dash.open({
													k: "book",
													id: 0,
													home: l.id,
													day: null,
													time: "",
												})
											}
										>
											Book a visit
										</button>
									)}
									<label
										className="k-row t-text"
										style={{ cursor: "pointer", minHeight: 38 }}
									>
										<input
											type="checkbox"
											className="k-check"
											checked={on}
											disabled={!on && m.s.compare.length >= 3}
											onChange={() =>
												dash.set({
													compare: on
														? m.s.compare.filter((x) => x !== l.id)
														: [...m.s.compare, l.id],
												})
											}
										/>
										Compare
									</label>
								</div>
							</DashCard>
						);
					})}
				</div>
			) : (
				<div className="k-empty">
					<h3 className="k-h3">No saved homes</h3>
					<p className="k-p">Choose the heart on a home to save it.</p>
					<Link className="k-btn" href="/search">
						Find homes
					</Link>
				</div>
			)}
		</div>
	);
}

export function SavedSearches() {
	const m = useMine();
	const list = m.s.searches;
	return (
		<div>
			<div className="kd-head">
				<div>
					<h1 className="k-h1">Saved searches</h1>
				</div>
				<Link className="k-btn" href="/search">
					New search
				</Link>
			</div>
			{list.length ? (
				<div className="k-box">
					{list.map((q) => (
						<div
							key={q.id}
							style={{
								display: "flex",
								gap: "16px 32px",
								flexWrap: "wrap",
								alignItems: "center",
								padding: "var(--pad)",
								borderBottom: "1px solid var(--line)",
							}}
						>
							<div style={{ flex: "1 1 260px", minWidth: 0 }}>
								<h3 className="k-h3">{q.name}</h3>
								<div className="k-small" style={{ marginTop: 4 }}>
									{q.what}
								</div>
								<div className="k-small">{q.fresh}</div>
							</div>
							<label
								className="k-small"
								style={{ display: "flex", gap: 8, alignItems: "center" }}
							>
								Tell me
								<select
									className="k-input"
									style={{
										width: "auto",
										minHeight: 40,
										padding: "8px 36px 8px 16px",
										fontSize: 14,
									}}
									value={q.every}
									onChange={(e) =>
										dash.set({
											searches: list.map((x) =>
												x.id === q.id ? { ...x, every: e.target.value } : x,
											),
										})
									}
								>
									<option>Straight away</option>
									<option>Every day</option>
									<option>Every week</option>
									<option>Never</option>
								</select>
							</label>
							<button
								type="button"
								className="k-link"
								onClick={() =>
									dash.act(
										{ searches: list.filter((x) => x.id !== q.id) },
										"Search deleted.",
									)
								}
							>
								Delete
							</button>
						</div>
					))}
				</div>
			) : (
				<div className="k-empty">
					<h3 className="k-h3">No saved searches</h3>
					<p className="k-p">Search for homes, then choose Save search.</p>
					<Link className="k-btn" href="/search">
						Search homes
					</Link>
				</div>
			)}
		</div>
	);
}
