"use client";
import type { Route } from "next";
import Link from "next/link";
import { useRef } from "react";
import { dash } from "@/data/dash-store";
import { when } from "@/data/from-api";
import { useSearches } from "@/data/hooks";
import { EVERY_WORD, type Every, searchWhat, siteFilters } from "@/data/searches";
import { store } from "@/data/store";
import { searchHref } from "@/lib/link-state";
import { client, problem, queryClient } from "@/utils/orpc";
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
													id: "",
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
	const q = useSearches();
	const list = q.data ?? [];
	const busy = useRef(new Set<string>());
	const change = async (id: string, every: Every) => {
		if (busy.current.has(id)) return;
		busy.current.add(id);
		try {
			await client.searches.update({ id, every });
			store.say(every === "never" ? "We stop emailing this search." : `Emails: ${EVERY_WORD[every].toLowerCase()}.`);
		} catch (e) {
			store.say(problem(e));
		}
		busy.current.delete(id);
		void queryClient.invalidateQueries({ queryKey: ["searches"] });
	};
	const remove = async (id: string) => {
		dash.closeAsk();
		try {
			await client.searches.remove({ id });
			store.say("Search deleted.");
		} catch (e) {
			store.say(problem(e));
		}
		void queryClient.invalidateQueries({ queryKey: ["searches"] });
		void queryClient.invalidateQueries({ queryKey: ["search-matches"] });
	};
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
			{q.isPending ? (
				<p className="k-p">Loading…</p>
			) : q.isError ? (
				<div className="k-empty">
					<h3 className="k-h3">Your searches did not load</h3>
					<p className="k-p">{problem(q.error)}</p>
					<button type="button" className="k-btn" onClick={() => q.refetch()}>
						Try again
					</button>
				</div>
			) : list.length ? (
				<div className="k-box">
					{list.map((s) => {
						const f = siteFilters(s.filters);
						return (
							<div
								key={s.id}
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
									<h3 className="k-h3">
										<Link className="k-link" href={searchHref(f) as Route}>
											{s.name}
										</Link>
									</h3>
									<div className="k-small" style={{ marginTop: 4 }}>
										{searchWhat(f)}
									</div>
									<div className="k-small">Saved {when(s.createdAt)}</div>
								</div>
								<label className="k-small" style={{ display: "flex", gap: 8, alignItems: "center" }}>
									Tell me
									<select
										className="k-input"
										style={{
											width: "auto",
											minHeight: 40,
											padding: "8px 36px 8px 16px",
											fontSize: 14,
										}}
										value={s.every}
										onChange={(e) => change(s.id, e.target.value as Every)}
									>
										{(Object.keys(EVERY_WORD) as Every[]).map((k) => (
											<option key={k} value={k}>
												{EVERY_WORD[k]}
											</option>
										))}
									</select>
								</label>
								<button
									type="button"
									className="k-link"
									onClick={() =>
										dash.confirm({
											t: `Delete ${s.name}?`,
											d: "We stop telling you about new homes for it.",
											a: "Delete",
											bad: true,
											yes: () => void remove(s.id),
										})
									}
								>
									Delete
								</button>
							</div>
						);
					})}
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
