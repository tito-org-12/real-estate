"use client";
import { useEffect, useRef, useState } from "react";

/** a field that answers at once and writes its value (to the address) after a short pause */
export function useDraft(
	value: string,
	commit: (v: string) => void,
	wait = 250,
) {
	const [draft, setDraft] = useState(value);
	const [was, setWas] = useState(value);
	const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
	const last = useRef(commit);
	last.current = commit;
	if (was !== value) {
		setWas(value);
		setDraft(value);
	}
	useEffect(() => () => clearTimeout(timer.current), []);
	const change = (v: string) => {
		setDraft(v);
		clearTimeout(timer.current);
		timer.current = setTimeout(() => last.current(v), wait);
	};
	const now = (v = draft) => {
		clearTimeout(timer.current);
		setDraft(v);
		last.current(v);
	};
	return [draft, change, now] as const;
}
