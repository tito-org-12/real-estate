"use client";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

const noop = () => () => {};

/* Light, dark, or as the phone or computer is set. Not in the design: the owner asked to keep a dark look. */
export function ThemeChoice() {
	const { theme, setTheme } = useTheme();
	const ready = useSyncExternalStore(
		noop,
		() => true,
		() => false,
	);
	const now = ready ? (theme ?? "system") : "";
	return (
		// biome-ignore lint/a11y/useSemanticElements: the design's segmented control and map; a fieldset adds a border and padding the design CSS does not reset
		<div className="k-segs" role="group" aria-label="Look">
			{(
				[
					["light", "Light"],
					["dark", "Dark"],
					["system", "Auto"],
				] as const
			).map(([v, label]) => (
				<button
					key={v}
					type="button"
					className={`k-seg ${now === v ? "on" : ""}`}
					aria-pressed={now === v}
					onClick={() => setTheme(v)}
				>
					{label}
				</button>
			))}
		</div>
	);
}
