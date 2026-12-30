"use client";
import { Scales } from "@phosphor-icons/react";
import Link from "next/link";
import { useState } from "react";
import { HomeCard } from "@/components/im/home-card";
import { priceText, rwf, sizeText } from "@/data/format";
import { useMatches, useNewHomes, useSaved, useSearches } from "@/data/hooks";
import type { Home } from "@/data/types";
import { useParam } from "@/lib/link-state";
import { NeedUser } from "./need-user";

const ROWS: [string, (p: Home) => string][] = [
	["Price", priceText],
	["Deposit", (p) => (p.deposit ? rwf(p.deposit) : "Not needed")],
	["Where", (p) => p.place],
	["Bedrooms", (p) => String(p.beds || "None")],
	["Size", (p) => sizeText(p.m2)],
	["Land title", (p) => (p.checked ? "Checked" : "Not checked yet")],
];

function Collection() {
	const [tab] = useParam("tab");
	const forYou = tab === "for-you";
	const saved = useSaved();
	// new homes for the person's saved searches; with none saved, the newest homes on the site
	const searches = useSearches();
	const hasSearches = !!searches.data?.length;
	const matches = useMatches();
	const fresh = useNewHomes(6);
	const forYouQ = hasSearches ? matches : fresh;
	const { data, isLoading: isPending } = forYou ? forYouQ : saved;
	const items = data ?? [];
	const [cmp, setCmp] = useState(false);
	const three = items.slice(0, 3);
	const can = !forYou && three.length > 1;
	return (
		<div className="page">
			<div className="w" style={{ paddingTop: "var(--top)" }}>
				<div className="w-head">
					<div>
						<h1 className="k-h1">
							{forYou ? "New homes for you" : "Saved homes"}
						</h1>
					</div>
					{can && (
						<button
							type="button"
							className="k-btn sec"
							onClick={() => setCmp(!cmp)}
						>
							<Scales className="ic" size={20} />
							{cmp ? "Close comparison" : "Compare homes"}
						</button>
					)}
				</div>
				{can && cmp && (
					<div
						className="kd-cmp"
						style={{ marginBottom: 32, animation: "k-in .2s ease" }}
					>
						<table>
							<thead>
								<tr>
									<th />
									{three.map((p) => (
										<th key={p.id} scope="col">
											{p.title}
										</th>
									))}
								</tr>
							</thead>
							<tbody>
								{ROWS.map(([k, g]) => (
									<tr key={k}>
										<th scope="row">{k}</th>
										{three.map((p) => (
											<td key={p.id}>{g(p)}</td>
										))}
									</tr>
								))}
							</tbody>
						</table>
					</div>
				)}
				{forYou && !hasSearches && !searches.isPending && (
					<p className="k-p" style={{ marginBottom: 24 }}>
						The newest homes on Imitungo Market. <Link className="k-link" href="/search">Save a search</Link> to see the
						new homes that fit you.
					</p>
				)}
				{forYou && hasSearches && (
					<p className="k-p" style={{ marginBottom: 24 }}>
						Homes from the last 7 days that fit your <Link className="k-link" href="/dashboard/searches">saved searches</Link>.
					</p>
				)}
				{!isPending && !items.length && forYou && (
					<div className="k-empty">
						<h2 className="k-h3">Nothing new this week</h2>
						<p className="k-p">We email you when a home that fits your searches appears.</p>
						<Link href="/search" className="k-btn">
							Search homes
						</Link>
					</div>
				)}
				{!isPending && !items.length && !forYou && (
					<div className="k-empty">
						<h2 className="k-h3">No saved homes yet</h2>
						<p className="k-p">Choose the heart on a home to save it.</p>
						<Link href="/search" className="k-btn">
							Find homes
						</Link>
					</div>
				)}
				<div className="k-cards">
					{items.map((p) => (
						<HomeCard key={p.id} home={p} />
					))}
				</div>
			</div>
		</div>
	);
}

export function Saved() {
	return (
		<NeedUser>
			<Collection />
		</NeedUser>
	);
}
