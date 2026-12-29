"use client";
/* The page, the tab and the filters live in the address, so a link or a refresh opens the same view
   (the design's readLink and writeLink). */
import type { Route } from "next";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import { type Filters, NO_FILTERS } from "@/data/types";

export function readFilters(q: URLSearchParams): Filters {
	const f: Record<string, unknown> = { ...NO_FILTERS };
	for (const k of Object.keys(NO_FILTERS) as (keyof Filters)[]) {
		const v = q.get(k);
		if (v === null) continue;
		const d = NO_FILTERS[k];
		f[k] =
			typeof d === "number"
				? Number(v) || 0
				: typeof d === "boolean"
					? v === "true"
					: v;
	}
	return f as Filters;
}

/** /search with only the filters that differ from "nothing chosen" */
export function searchHref(
	p: Partial<Filters> = {},
	extra: Record<string, string> = {},
) {
	const f = { ...NO_FILTERS, ...p };
	const q = new URLSearchParams();
	for (const k of Object.keys(NO_FILTERS) as (keyof Filters)[])
		if (f[k] !== NO_FILTERS[k]) q.set(k, String(f[k]));
	for (const [k, v] of Object.entries(extra)) q.set(k, v);
	const s = q.toString();
	return s ? `/search?${s}` : "/search";
}

/** one value in the address, such as ?tab=for-you; replace keeps the back button for real pages */
export function useParam(key: string, fallback = "") {
	const q = useSearchParams();
	const router = useRouter();
	const path = usePathname();
	const value = q.get(key) ?? fallback;
	const set = useCallback(
		(v: string) => {
			const n = new URLSearchParams(q.toString());
			if (!v || v === fallback) n.delete(key);
			else n.set(key, v);
			const s = n.toString();
			router.replace((s ? `${path}?${s}` : path) as Route, { scroll: false });
		},
		[q, router, path, key, fallback],
	);
	return [value, set] as const;
}

export function useFilters() {
	const q = useSearchParams();
	const router = useRouter();
	const f = useMemo(() => readFilters(q), [q]);
	const view = q.get("view") ?? "";
	const setF = useCallback(
		(p: Partial<Filters>) =>
			router.replace(
				searchHref({ ...f, ...p }, view ? { view } : {}) as Route,
				{ scroll: false },
			),
		[f, router, view],
	);
	return [f, setF] as const;
}

/** several values in the address at once (one replace, so none is lost); "" or null removes a value */
export function useSetParams() {
	const q = useSearchParams();
	const router = useRouter();
	const path = usePathname();
	return useCallback(
		(patch: Record<string, string | null>) => {
			const n = new URLSearchParams(q.toString());
			for (const [k, v] of Object.entries(patch))
				if (v) n.set(k, v);
				else n.delete(k);
			const s = n.toString();
			router.replace((s ? `${path}?${s}` : path) as Route, { scroll: false });
		},
		[q, router, path],
	);
}
