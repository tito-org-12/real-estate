"use client";
import {
	Bell,
	CaretDown,
	ListBullets,
	MapPin,
	MapTrifold,
	SlidersHorizontal,
	X,
} from "@phosphor-icons/react";
import type { Route } from "next";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useState } from "react";
import { needSignIn } from "@/components/im/heart";
import { HomeCard } from "@/components/im/home-card";
import { SidePanel } from "@/components/im/side-panel";
import { short, TYPE_WORD } from "@/data/format";
import { useHomes, useSearches } from "@/data/hooks";
import { searchKey, siteFilters } from "@/data/searches";
import { MAX } from "@/data/places";
import { store, useStore } from "@/data/store";
import { type Filters, NO_FILTERS } from "@/data/types";
import { searchHref, useFilters } from "@/lib/link-state";
import { useDraft } from "@/lib/use-draft";
import { useSmall } from "@/lib/use-screen";
import { SearchMap } from "./area-map";
import { Suggestions, useSuggest } from "./suggest";

const TYPES: [Filters["type"], string][] = [
	["All", "Any"],
	["Houses", "House"],
	["Apartments", "Apartment"],
	["Commercial", "Commercial"],
	["Land", "Land"],
];
const BEDS: [number, string][] = [
	[0, "Any"],
	[1, "1+"],
	[2, "2+"],
	[3, "3+"],
	[4, "4+"],
];
const SORTS: [Filters["sort"], string][] = [
	["new", "Newest first"],
	["low", "Lowest price first"],
	["high", "Highest price first"],
];
const TITLE: Record<Filters["type"], string> = {
	All: "Homes",
	Houses: "Houses",
	Apartments: "Apartments",
	Commercial: "Offices and shops",
	Land: "Land",
};

const digits = (v: string) => v.replace(/\D/g, "");
const dots = (v: string) =>
	digits(v) ? Number(digits(v)).toLocaleString("en-US") : "";
const count = (f: Filters, n: number) =>
	f.type === "Land"
		? `${n}${n === 1 ? " plot" : " plots"}`
		: f.type === "Commercial"
			? `${n}${n === 1 ? " place" : " places"}`
			: `${n}${n === 1 ? " home" : " homes"}`;

function Price({
	f,
	setF,
	label,
}: {
	f: Filters;
	setF: (p: Partial<Filters>) => void;
	label: string;
}) {
	const [lo, setLo] = useDraft(f.min, (v) => setF({ min: v }));
	const [hi, setHi] = useDraft(f.max, (v) => setF({ max: v }));
	return (
		<div>
			<span className="k-label">{label}</span>
			<div className="w-two">
				<input
					className="k-input"
					inputMode="numeric"
					aria-label="Lowest price"
					placeholder="Lowest"
					value={dots(lo)}
					onChange={(e) => setLo(digits(e.target.value))}
				/>
				<input
					className="k-input"
					inputMode="numeric"
					aria-label="Highest price"
					placeholder="Highest"
					value={dots(hi)}
					onChange={(e) => setHi(digits(e.target.value))}
				/>
			</div>
		</div>
	);
}

export function SearchPage() {
	const router = useRouter();
	const path = usePathname();
	const q = useSearchParams();
	const small = useSmall();
	const [f, setF] = useFilters();
	const view = q.get("view") === "map";
	const found = useHomes(f);
	const data = found.data?.pages[0];
	const homes = found.data?.pages.flatMap((pg) => pg.homes) ?? [];
	const n = data?.total ?? 0;
	const [pop, setPop] = useState("");
	const [panel, setPanel] = useState(false);
	const [hot, setHot] = useState("");
	const [sug, setSug] = useState(false);
	const user = useStore((s) => s.user);
	const key = searchHref(f);
	const mine = useSearches().data;
	const savedId = mine?.find((x) => searchKey(siteFilters(x.filters)) === searchKey(f))?.id;
	const saved = !!savedId;

	const [text, setText, textNow] = useDraft(f.text, (v) => setF({ text: v }));
	const sg = useSuggest(f.deal, text);
	const nums = [Number(f.min) || 0, Number(f.max) || 0];
	const used = [
		f.text,
		f.type !== "All",
		f.min,
		f.max,
		f.beds,
		f.checked,
		f.garden,
		f.furnished,
	].filter(Boolean).length;
	const show = n ? `Show ${count(f, n)}` : "Nothing matches";
	const priceLabel = f.deal === "Rent" ? "Rent a month in Rwf" : "Price in Rwf";
	const clear = () => setF({ ...NO_FILTERS, deal: f.deal, sort: f.sort });
	const setDeal = (deal: Filters["deal"]) =>
		setF({ deal, min: "", max: "", furnished: false });
	const saveSearch = () =>
		user ? void store.toggleSearch(f, savedId) : needSignIn((h) => router.push(h), key);
	const saveLabel = saved ? "Search saved" : "Save search";
	const flip = () => {
		window.scrollTo(0, 0);
		const n2 = new URLSearchParams(q.toString());
		if (view) n2.delete("view");
		else n2.set("view", "map");
		router.replace(`${path}?${n2}` as Route, { scroll: false });
	};

	const tags: { t: string; go: () => void }[] = [
		...(f.text.trim()
			? [{ t: f.text.trim(), go: () => setF({ text: "" }) }]
			: []),
		...(f.type !== "All"
			? [{ t: TYPE_WORD[f.type], go: () => setF({ type: "All" }) }]
			: []),
		...(nums[0]
			? [{ t: `From ${short(nums[0])}`, go: () => setF({ min: "" }) }]
			: []),
		...(nums[1]
			? [{ t: `Up to ${short(nums[1])}`, go: () => setF({ max: "" }) }]
			: []),
		...(f.beds
			? [{ t: `${f.beds}+ bedrooms`, go: () => setF({ beds: 0 }) }]
			: []),
		...(f.checked
			? [{ t: "Land title checked", go: () => setF({ checked: false }) }]
			: []),
		...(f.garden ? [{ t: "Garden", go: () => setF({ garden: false }) }] : []),
		...(f.furnished
			? [{ t: "Furnished", go: () => setF({ furnished: false }) }]
			: []),
	];

	const chips = <T,>(list: [T, string][], cur: T, set: (v: T) => void) => (
		<div className="k-row" style={{ gap: 8 }}>
			{list.map(([v, label]) => (
				<button
					key={label}
					type="button"
					className={`k-chip ${cur === v ? "on" : ""}`}
					aria-pressed={cur === v}
					onClick={() => set(v)}
				>
					{label}
				</button>
			))}
		</div>
	);
	/* a plain function, not a component: called inline, so the fields inside keep their focus */
	const Pop = ({
		id,
		label,
		on,
		cls = "",
		children,
		clearIt,
		box = "",
	}: {
		id: string;
		label: string;
		on: boolean;
		cls?: string;
		children: ReactNode;
		clearIt?: () => void;
		box?: string;
	}) => (
		<div className={`desk w-pop ${cls}`}>
			<button
				type="button"
				className="k-chip"
				aria-expanded={pop === id}
				aria-pressed={on}
				onClick={() => setPop(pop === id ? "" : id)}
			>
				{label}
				<CaretDown className="ic" size={16} />
			</button>
			{pop === id && (
				<>
					{/* biome-ignore lint/a11y/useKeyWithClickEvents: closes on a click outside; Escape for keyboards */}
					{/* biome-ignore lint/a11y/noStaticElementInteractions: see above */}
					<div className="w-shut" onClick={() => setPop("")} />
					<div className={`w-box ${box}`} role="dialog" aria-label={label}>
						{children}
						{clearIt && (
							<div className="end">
								<button
									type="button"
									className="k-btn quiet sm"
									onClick={clearIt}
								>
									Clear
								</button>
								<button
									type="button"
									className="k-btn sm"
									onClick={() => setPop("")}
								>
									{show}
								</button>
							</div>
						)}
					</div>
				</>
			)}
		</div>
	);
	const segs = (cls: string) => (
		// biome-ignore lint/a11y/useSemanticElements: the design's segmented control and map; a fieldset adds a border and padding the design CSS does not reset
		<div className={`k-segs ${cls}`} role="group" aria-label="Looking to">
			{(["Buy", "Rent"] as const).map((m) => (
				<button
					key={m}
					type="button"
					className={`k-seg ${f.deal === m ? "on" : ""}`}
					aria-pressed={f.deal === m}
					onClick={() => setDeal(m)}
				>
					{m}
				</button>
			))}
		</div>
	);

	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: Escape closes the small pop-ups
		<div
			className="page"
			onKeyDown={(e) => {
				if (e.key === "Escape") {
					setPop("");
					setSug(false);
				}
			}}
		>
			<div className="w-bar">
				<div className="w">
					{segs("")}
					<div className="w-where">
						<MapPin className="ic" size={20} />
						<input
							className="k-input"
							aria-label="Where"
							autoComplete="off"
							placeholder="District, sector or home"
							value={text}
							onChange={(e) => {
								setText(e.target.value);
								setSug(true);
							}}
							onFocus={() => setSug(true)}
							onBlur={() => setSug(false)}
							onKeyDown={(e) => {
								if (e.key === "Enter") {
									textNow();
									e.currentTarget.blur();
								}
							}}
						/>
						{sug &&
							(small || sg.hits.length + sg.named.length > 0 || sg.typed) && (
								<Suggestions
									s={sg}
									counts
									head={small && !sg.typed ? "Popular places" : undefined}
									onPlace={(t) => {
										setSug(false);
										textNow(t);
									}}
									onHome={(p) => router.push(`/homes/${p.id}` as Route)}
								/>
							)}
					</div>
					{Pop({
						id: "price",
						on: !!(nums[0] || nums[1]),
						label:
							nums[0] && nums[1]
								? `${short(nums[0])} to ${short(nums[1])}`
								: nums[1]
									? `Up to ${short(nums[1])}`
									: nums[0]
										? `From ${short(nums[0])}`
										: "Price",
						clearIt: () => setF({ min: "", max: "" }),
						children: (
							<>
								<Price f={f} setF={setF} label={priceLabel} />
								{chips(
									MAX[f.deal].map(
										(x) => [String(x), `Up to ${short(x)}`] as [string, string],
									),
									f.min ? "" : f.max,
									(v) => setF({ min: "", max: v }),
								)}
							</>
						),
					})}
					{Pop({
						id: "type",
						on: f.type !== "All",
						label: f.type === "All" ? "Type" : TYPE_WORD[f.type],
						clearIt: () => setF({ type: "All" }),
						children: <>{chips(TYPES, f.type, (type) => setF({ type }))}</>,
					})}
					{Pop({
						id: "beds",
						cls: "p-beds",
						on: !!f.beds,
						label: f.beds ? `${f.beds}+ bedrooms` : "Bedrooms",
						clearIt: () => setF({ beds: 0 }),
						children: <>{chips(BEDS, f.beds, (beds) => setF({ beds }))}</>,
					})}
					<button
						type="button"
						className="k-chip"
						onClick={() => {
							setPanel(true);
							setPop("");
						}}
					>
						<SlidersHorizontal className="ic" size={18} />
						{used ? `Filters (${used})` : "Filters"}
					</button>
					{Pop({
						id: "sort",
						on: f.sort !== "new",
						label: {
							new: "Sort: newest",
							low: "Lowest price",
							high: "Highest price",
						}[f.sort],
						box: "p-sorts",
						children: (
							<>
								{SORTS.map(([k, label]) => (
									<button
										key={k}
										type="button"
										aria-pressed={f.sort === k}
										onClick={() => {
											setPop("");
											setF({ sort: k });
										}}
									>
										{label}
									</button>
								))}
							</>
						),
					})}
					<div className="desk" style={{ flex: 1 }} />
					<button
						type="button"
						className="k-btn sec desk"
						onClick={saveSearch}
						aria-label={saveLabel}
					>
						<Bell className="ic" size={18} />
						<span>{saveLabel}</span>
					</button>
				</div>
			</div>

			<div className={`w-split ${view ? "map" : ""}`}>
				<section className="w-list">
					{small && segs("p-deal")}
					<div className="w-head">
						<div>
							<h1 className="k-h1">
								{TITLE[f.type] +
									(f.deal === "Rent" ? " to rent" : " for sale") +
									(f.text.trim() ? ` in ${f.text.trim()}` : "")}
							</h1>
							<p className="k-p">{count(f, n)}</p>
						</div>
						{small && (
							<select
								className="k-input p-sort"
								aria-label="Sort"
								value={f.sort}
								onChange={(e) =>
									setF({ sort: e.target.value as Filters["sort"] })
								}
							>
								<option value="new">Newest</option>
								<option value="low">Lowest price</option>
								<option value="high">Highest price</option>
							</select>
						)}
					</div>
					{tags.length > 0 && (
						<div className="w-tags">
							{tags.map((t) => (
								<button
									key={t.t}
									type="button"
									aria-label={`Remove ${t.t}`}
									onClick={t.go}
								>
									{t.t}
									<X className="ic" size={14} />
								</button>
							))}
							<button type="button" className="k-link" onClick={clear}>
								Clear all
							</button>
						</div>
					)}
					{data && !n && (
						<div className="k-empty">
							<h2 className="k-h3">No homes match</h2>
							<p className="k-p">
								Try a higher price, a wider area or fewer filters.
							</p>
							<div className="k-row">
								<button type="button" className="k-btn" onClick={clear}>
									Clear filters
								</button>
								<button
									type="button"
									className="k-btn sec"
									onClick={saveSearch}
								>
									{saveLabel}
								</button>
							</div>
						</div>
					)}
					<div className="k-cards">
						{homes.map((p, i) => (
							<HomeCard
								key={p.id}
								home={p}
								priority={i < 2}
								hot={hot === p.id}
								onEnter={small ? undefined : () => setHot(p.id)}
								onLeave={() => setHot("")}
							/>
						))}
					</div>
					{found.hasNextPage && (
						<div className="k-row" style={{ justifyContent: "center", marginTop: 24 }}>
							<button
								type="button"
								className="k-btn sec"
								disabled={found.isFetchingNextPage}
								onClick={() => void found.fetchNextPage()}
							>
								{found.isFetchingNextPage ? "Loading…" : `Show more (${homes.length} of ${n})`}
							</button>
						</div>
					)}
				</section>
				<aside className="w-mapside">
					<SearchMap homes={homes} hot={hot} small={small} open={view} />
				</aside>
			</div>
			<button type="button" className="k-btn w-flip" onClick={flip}>
				{view ? (
					<ListBullets className="ic" size={20} />
				) : (
					<MapTrifold className="ic" size={20} />
				)}
				{view ? "List" : "Map"}
			</button>

			{panel && (
				<SidePanel
					title="Filters"
					onClose={() => setPanel(false)}
					footApart
					foot={
						<>
							<button type="button" className="k-btn quiet" onClick={clear}>
								Clear all
							</button>
							<button
								type="button"
								className="k-btn"
								onClick={() => setPanel(false)}
							>
								{show}
							</button>
						</>
					}
				>
					<Price f={f} setF={setF} label={priceLabel} />
					<div>
						<span className="k-label">Type</span>
						{chips(TYPES, f.type, (type) => setF({ type }))}
					</div>
					<div>
						<span className="k-label">Bedrooms</span>
						{chips(BEDS, f.beds, (beds) => setF({ beds }))}
					</div>
					<div>
						<span className="k-label">Only show</span>
						<div className="k-box">
							{(
								[
									["checked", "Land title checked"],
									["garden", "Has a garden"],
									...(f.deal === "Rent"
										? ([["furnished", "Furnished"]] as const)
										: []),
								] as const
							).map(([k, label]) => (
								<label key={k} className="kd-pick">
									<input
										type="checkbox"
										className="k-check"
										checked={f[k]}
										onChange={() => setF({ [k]: !f[k] })}
									/>
									<span>{label}</span>
								</label>
							))}
						</div>
					</div>
					<button type="button" className="k-btn sec" onClick={saveSearch}>
						<Bell className="ic" size={18} />
						{saveLabel}
					</button>
				</SidePanel>
			)}
		</div>
	);
}
