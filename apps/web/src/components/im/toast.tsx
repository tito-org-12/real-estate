"use client";
import { store, useStore } from "@/data/store";

/* the small message at the bottom; it answers what someone just did */
export function Toast() {
	const t = useStore((s) => s.toast);
	if (!t) return null;
	return (
		// biome-ignore lint/a11y/useSemanticElements: the design's toast; the design CSS styles this element, an output would read the same
		<div className="kd-toast" role="status">
			<span>{t.text}</span>
			{t.run && (
				<button
					type="button"
					onClick={() => {
						const run = t.run;
						store.hush();
						run?.();
					}}
				>
					{t.act}
				</button>
			)}
		</div>
	);
}
