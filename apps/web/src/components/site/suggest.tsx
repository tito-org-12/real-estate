"use client";
import { HouseLine, MapPin } from "@phosphor-icons/react";
import { useNamed, usePlaces } from "@/data/hooks";
import type { Deal, Home } from "@/data/types";

/* the places and homes that match what people type in a "Place" field */
export function useSuggest(deal: Deal, text: string) {
	const places = usePlaces(deal).data ?? [];
	const named = useNamed(deal, text).data ?? [];
	const w = text.trim().toLowerCase();
	const hits = (
		w
			? places.filter((p) => p.t.toLowerCase().includes(w))
			: places.filter((p) => p.d === "District" && p.k)
	).slice(0, 6);
	return { hits, named, typed: !!w };
}

export function Suggestions({
	s,
	head,
	counts,
	onPlace,
	onHome,
}: {
	s: ReturnType<typeof useSuggest>;
	head?: string;
	/** "3 homes"; never on the home page */
	counts?: boolean;
	onPlace: (t: string) => void;
	onHome: (p: Home) => void;
}) {
	return (
		<div className="w-sug" id="place-sug">
			{head && <p>{head}</p>}
			{s.hits.map((p) => (
				<button
					key={p.t}
					type="button"
					onMouseDown={(e) => {
						e.preventDefault();
						onPlace(p.t);
					}}
				>
					<MapPin className="ic" size={20} />
					<span>
						<b>{p.t}</b>
						<small>{p.d}</small>
					</span>
					{counts && <em>{p.k + (p.k === 1 ? " home" : " homes")}</em>}
				</button>
			))}
			{s.named.map((p) => (
				<button
					key={p.id}
					type="button"
					onMouseDown={(e) => {
						e.preventDefault();
						onHome(p);
					}}
				>
					<HouseLine className="ic" size={20} />
					<span>
						<b>{p.title}</b>
						<small>{p.place}</small>
					</span>
				</button>
			))}
			{!s.hits.length && !s.named.length && (
				<p>No place with that name. Try a district such as Gasabo.</p>
			)}
		</div>
	);
}
