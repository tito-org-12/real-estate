"use client";
/* The only door from pages to data. Today every query reads the sample files.
   At integration swap each queryFn for the orpc call (utils/orpc.ts); pages do not change. */
import { useQuery } from "@tanstack/react-query";
import { district, sector } from "./format";
import { AGENTS, agentSlug } from "./sample/agents";
import { GUIDES } from "./sample/guides";
import { FAQ } from "./sample/help";
import { HOMES } from "./sample/homes";
import { useStore } from "./store";
import type { Deal, Filters, Home } from "./types";

export const PAGE_SIZE = 24;

export function filterHomes(list: Home[], f: Filters) {
	const text = f.text.trim().toLowerCase();
	const min = Number(f.min) || 0;
	const max = Number(f.max) || 0;
	const out = list.filter(
		(p) =>
			p.deal === f.deal &&
			(f.type === "All" || p.type === f.type) &&
			(!text || `${p.title} ${p.place}`.toLowerCase().includes(text)) &&
			(!min || p.amount >= min) &&
			(!max || p.amount <= max) &&
			(!f.beds || p.beds >= f.beds) &&
			(!f.checked || p.checked) &&
			(!f.garden || p.garden) &&
			(!f.furnished || p.furnished),
	);
	if (f.sort === "low") out.sort((a, b) => a.amount - b.amount);
	if (f.sort === "high") out.sort((a, b) => b.amount - a.amount);
	return out;
}

/** search results; paged so the API can page on the server */
export const useHomes = (f: Filters, page = 1) =>
	useQuery({
		queryKey: ["homes", f, page],
		queryFn: async () => {
			const all = filterHomes(HOMES, f);
			return {
				total: all.length,
				homes: all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
			};
		},
		placeholderData: (prev) => prev,
	});

export const useHomesById = (ids: number[]) =>
	useQuery({
		queryKey: ["homes-by-id", ids],
		queryFn: async () =>
			ids
				.map((id) => HOMES.find((p) => p.id === id))
				.filter((p): p is Home => !!p),
	});

export const useHome = (id: number) =>
	useQuery({
		queryKey: ["home", id],
		queryFn: async () => HOMES.find((p) => p.id === id) ?? null,
	});

/** places for the search suggestions: districts first, then sectors with the most homes for this deal */
export const usePlaces = (deal: Deal) =>
	useQuery({
		queryKey: ["places", deal],
		queryFn: async () => {
			const names = [
				...new Set(HOMES.flatMap((p) => [district(p), sector(p)])),
			];
			const districts = new Set(HOMES.map(district));
			return names
				.map((t) => {
					const k = HOMES.filter(
						(p) =>
							p.deal === deal &&
							p.place.toLowerCase().includes(t.toLowerCase()),
					).length;
					const of = HOMES.find((p) => sector(p) === t);
					return {
						t,
						d: districts.has(t) ? "District" : `In ${of ? district(of) : ""}`,
						k,
					};
				})
				.sort(
					(a, b) =>
						Number(b.d === "District") - Number(a.d === "District") ||
						b.k - a.k,
				);
		},
	});

/** homes whose name matches what people type */
export const useNamed = (deal: Deal, text: string) =>
	useQuery({
		queryKey: ["named", deal, text],
		queryFn: async () => {
			const w = text.trim().toLowerCase();
			return w
				? HOMES.filter(
						(p) => p.deal === deal && p.title.toLowerCase().includes(w),
					).slice(0, 3)
				: [];
		},
	});

export const useAgents = () =>
	useQuery({ queryKey: ["agents"], queryFn: async () => AGENTS });

export const useAgent = (slug: string) =>
	useQuery({
		queryKey: ["agent", slug],
		queryFn: async () => {
			const agent = AGENTS.find((a) => agentSlug(a.name) === slug) ?? null;
			return agent
				? { agent, homes: HOMES.filter((p) => p.agent === agent.name) }
				: null;
		},
	});

export const agentOf = (h: Home) =>
	AGENTS.find((a) => a.name === h.agent) ?? AGENTS[0];

export const useGuides = () =>
	useQuery({ queryKey: ["guides"], queryFn: async () => GUIDES });

export const useGuide = (slug: string) =>
	useQuery({
		queryKey: ["guide", slug],
		queryFn: async () => GUIDES.find((g) => g.slug === slug) ?? null,
	});

export const useFaq = () =>
	useQuery({ queryKey: ["faq"], queryFn: async () => FAQ });

export const useSaved = () => {
	const ids = useStore((s) => s.saved);
	return useHomesById(ids);
};
