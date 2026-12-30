/* Who can move a home from one status to another. Only staff can make a home live. */

export type HomeStatus =
	| "in_review"
	| "live"
	| "needs_changes"
	| "paused"
	| "hidden"
	| "sold"
	| "rented";

/** what the public can open; sold and rented stay readable for links people kept */
export const PUBLIC_STATUSES: HomeStatus[] = ["live", "sold", "rented"];

/** the owner's own buttons: Pause, Show again, Mark as sold or rented */
export function ownerCan(
	from: HomeStatus,
	to: HomeStatus,
	deal: "sale" | "rent",
): boolean {
	if (from === "live" && to === "paused") return true;
	if (from === "paused" && to === "live") return true;
	if ((from === "live" || from === "paused") && to === (deal === "rent" ? "rented" : "sold"))
		return true;
	return false;
}

/** staff: approve, send back, hide, show again */
export function staffCan(from: HomeStatus, to: HomeStatus): boolean {
	if (from === "in_review") return to === "live" || to === "needs_changes";
	if (from === "live") return to === "hidden";
	if (from === "hidden") return to === "live";
	return false;
}

/** an owner may edit these; an edit to a live or paused home waits for the check as a change */
export const EDITABLE: HomeStatus[] = [
	"in_review",
	"needs_changes",
	"live",
	"paused",
];

/** an owner may delete a home that was never live */
export const DELETABLE: HomeStatus[] = ["in_review", "needs_changes"];
