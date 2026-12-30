"use client";
import { useSyncExternalStore } from "react";

const media = (q: string) => ({
	subscribe: (cb: () => void) => {
		const m = window.matchMedia(q);
		m.addEventListener("change", cb);
		return () => m.removeEventListener("change", cb);
	},
	get: () => window.matchMedia(q).matches,
});

const small = media("(max-width: 920px)");
/** the design's "small": phones and tablets, 920px wide or less. The server renders the computer layout. */
export const useSmall = () =>
	useSyncExternalStore(small.subscribe, small.get, () => false);

const onScroll = (cb: () => void) => {
	window.addEventListener("scroll", cb, { passive: true });
	return () => window.removeEventListener("scroll", cb);
};
/** true once the page moved down a little; the menu over the top photo turns white */
export const useScrolled = () =>
	useSyncExternalStore(
		onScroll,
		() => window.scrollY > 24,
		() => false,
	);

export const toTop = () =>
	window.scrollTo({
		top: 0,
		behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
			? "auto"
			: "smooth",
	});
