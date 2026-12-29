"use client";
import { useEffect, useState } from "react";

/** form answers that survive a refresh or a trip to another page (this tab only) */
export function useKept<T extends object>(key: string, start: T) {
	const [v, setV] = useState<T>(start);
	const [ready, setReady] = useState(false);
	// biome-ignore lint/correctness/useExhaustiveDependencies: read once, when the page opens
	useEffect(() => {
		try {
			const s = sessionStorage.getItem(key);
			if (s) setV({ ...start, ...JSON.parse(s) });
		} catch {}
		setReady(true);
	}, [key]);
	useEffect(() => {
		if (ready) sessionStorage.setItem(key, JSON.stringify(v));
	}, [key, v, ready]);
	const forget = () => {
		sessionStorage.removeItem(key);
		setV(start);
	};
	return [v, setV, forget] as const;
}
