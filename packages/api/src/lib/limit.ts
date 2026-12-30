import { ORPCError } from "@orpc/server";

/* Limits kept in memory: right for one server. With more than one server, move them to the database
   or Redis, or each server allows the full amount. */
const hits = new Map<string, number[]>();

/** true if this key was used fewer than max times in the last windowSec seconds (and counts this use) */
export function allow(key: string, max: number, windowSec: number) {
	const now = Date.now();
	const recent = (hits.get(key) ?? []).filter(
		(t) => now - t < windowSec * 1000,
	);
	if (recent.length >= max) {
		hits.set(key, recent);
		return false;
	}
	recent.push(now);
	hits.set(key, recent);
	// a crude cap on memory: forget everything rather than grow without end
	if (hits.size > 100_000) hits.clear();
	return true;
}

/** like allow, but refuses the call */
export function limit(key: string, max: number, windowSec: number) {
	if (!allow(key, max, windowSec))
		throw new ORPCError("TOO_MANY_REQUESTS", {
			message: "Too many tries. Wait a little and try again.",
		});
}
