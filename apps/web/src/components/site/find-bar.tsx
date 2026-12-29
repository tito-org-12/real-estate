"use client";
import { CaretDown, MagnifyingGlass } from "@phosphor-icons/react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { rwf } from "@/data/format";
import { MAX } from "@/data/sample/homes";
import { type Deal, type HomeType, NO_FILTERS } from "@/data/types";
import { searchHref } from "@/lib/link-state";
import { useSmall } from "@/lib/use-screen";
import { Suggestions, useSuggest } from "./suggest";

/* The home page search: Buy or Rent, place, type, highest price. Buy and Rent show only here and on the search page. */
export function FindBar() {
	const router = useRouter();
	const small = useSmall();
	const [deal, setDeal] = useState<Deal>("Buy");
	const [text, setText] = useState("");
	const [type, setType] = useState<HomeType | "All">("All");
	const [max, setMax] = useState("");
	const [sug, setSug] = useState(false);
	const sg = useSuggest(deal, text);
	const go = (t = text) =>
		router.push(
			searchHref({ ...NO_FILTERS, deal, text: t, type, max }) as Route,
		);
	const open =
		sug && (small || sg.hits.length + sg.named.length > 0 || sg.typed);

	return (
		<div className="w-find">
			{/* biome-ignore lint/a11y/useSemanticElements: the design's segmented control and map; a fieldset adds a border and padding the design CSS does not reset */}
			<div className="k-segs" role="group" aria-label="Looking to">
				{(["Buy", "Rent"] as const).map((m) => (
					<button
						key={m}
						type="button"
						className={`k-seg ${deal === m ? "on" : ""}`}
						aria-pressed={deal === m}
						onClick={() => {
							setDeal(m);
							setMax("");
						}}
					>
						{m}
					</button>
				))}
			</div>
			<div className="place w-cell">
				<label htmlFor="find-place">Place</label>
				<input
					id="find-place"
					className="k-input"
					autoComplete="off"
					placeholder="District, sector or home"
					value={text}
					role="combobox"
					aria-expanded={open}
					aria-controls="place-sug"
					onChange={(e) => {
						setText(e.target.value);
						setSug(true);
					}}
					onFocus={() => setSug(true)}
					onBlur={() => setSug(false)}
					onKeyDown={(e) => {
						if (e.key === "Enter") go();
						if (e.key === "Escape") setSug(false);
					}}
				/>
				{open && (
					<Suggestions
						s={sg}
						head={small && !sg.typed ? "Popular places" : undefined}
						onPlace={(t) => {
							setText(t);
							setSug(false);
							go(t);
						}}
						onHome={(p) => router.push(`/homes/${p.id}` as Route)}
					/>
				)}
			</div>
			<div className="w-cell">
				<label htmlFor="find-type">Type</label>
				<select
					id="find-type"
					className="k-input"
					value={type}
					onChange={(e) => setType(e.target.value as HomeType | "All")}
				>
					<option value="All">Any type</option>
					<option value="Houses">House</option>
					<option value="Apartments">Apartment</option>
					<option value="Commercial">Commercial</option>
					<option value="Land">Land</option>
				</select>
				<CaretDown className="ic" size={16} />
			</div>
			<div className="w-cell">
				<label htmlFor="find-price">Highest price</label>
				<select
					id="find-price"
					className="k-input"
					value={max}
					onChange={(e) => setMax(e.target.value)}
				>
					<option value="">Any price</option>
					{MAX[deal].map((v) => (
						<option key={v} value={String(v)}>
							{`Up to ${rwf(v)}`}
						</option>
					))}
				</select>
				<CaretDown className="ic" size={16} />
			</div>
			<button type="button" className="k-btn big" onClick={() => go()}>
				<MagnifyingGlass className="ic" size={20} />
				Search
			</button>
		</div>
	);
}
