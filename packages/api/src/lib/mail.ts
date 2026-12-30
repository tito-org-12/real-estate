/* Queue an email. It is written and sent by the job runner in apps/server (mail/templates.ts). */
import type { Tx } from "@my-better-t-app/db";
import { emailJobs } from "@my-better-t-app/db/schema";
import { sql } from "drizzle-orm";
import type { MailKind } from "../mail/templates";

/** emails about an action wait this long, so Undo can still stop them */
export const UNDO_DELAY = 15;

export async function queueMail(
	tx: Tx,
	m: {
		key: string;
		/** null for an invite to an address with no account; data.toEmail says where */
		toUserId: string | null;
		kind: MailKind;
		data: Record<string, unknown>;
		/** seconds to wait before sending */
		delay?: number;
	},
) {
	await tx
		.insert(emailJobs)
		.values({
			key: m.key,
			toUserId: m.toUserId,
			kind: m.kind,
			data: m.data,
			sendAfter: sql`now() + make_interval(secs => ${m.delay ?? UNDO_DELAY})`,
		})
		.onConflictDoNothing({ target: emailJobs.key });
	return m.key;
}
