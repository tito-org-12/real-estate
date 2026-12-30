/* The alert switches in dashboard settings, and which emails each one stops. A notification for the
   bell is written either way. Emails not listed here (a home went live, sign-in codes, invites, an
   agent's approval) cannot be switched off. */
import type { MailKind } from "./templates";

export const ALERTS = [
	"matches",
	"price",
	"messages",
	"enquiries",
	"visits",
	"requests",
	"agentReplies",
	"changes",
	"team",
] as const;
export type Alert = (typeof ALERTS)[number];

const OF: Partial<Record<MailKind, Alert>> = {
	search_match: "matches",
	price_drop: "price",
	message_unread: "messages",
	enquiry_new: "enquiries",
	visit_requested: "visits",
	visit_confirmed: "visits",
	visit_moved: "visits",
	visit_cancelled: "visits",
	owner_request: "requests",
	owner_request_accepted: "agentReplies",
	home_needs_changes: "changes",
	change_rejected: "changes",
	team_joined: "team",
};

/** false when the person switched this kind of email off */
export function wanted(kind: string, alerts: Record<string, boolean> | undefined) {
	const a = OF[kind as MailKind];
	return !a || alerts?.[a] !== false;
}
