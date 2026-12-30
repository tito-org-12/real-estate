/* The activity log, and Undo built on it: a change remembers the values before it, and Undo puts them
   back if nothing else changed since. */
import type { Tx } from "@my-better-t-app/db";
import { activityLog, emailJobs } from "@my-better-t-app/db/schema";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";

export async function log(
	tx: Tx,
	e: {
		actorId: string | null;
		action: string;
		subjectId?: string;
		text: string;
		prev?: Record<string, unknown>;
		mailKey?: string;
	},
) {
	await tx.insert(activityLog).values({
		actorId: e.actorId,
		action: e.action,
		subjectId: e.subjectId ?? null,
		text: e.text,
		data: e.prev || e.mailKey ? { prev: e.prev, mailKey: e.mailKey } : null,
	});
}

/** Undo works for 2 minutes after the change */
const UNDO_WINDOW = "2 minutes";

/**
 * The last change this person made to this subject, if it can still be undone.
 * Marks it undone and stops the email it queued. Returns the values to put back.
 */
export async function takeUndo(tx: Tx, actorId: string, subjectId: string) {
	const [last] = await tx
		.select()
		.from(activityLog)
		.where(
			and(
				eq(activityLog.actorId, actorId),
				eq(activityLog.subjectId, subjectId),
				gt(activityLog.createdAt, sql`now() - interval '${sql.raw(UNDO_WINDOW)}'`),
			),
		)
		.orderBy(desc(activityLog.createdAt))
		.limit(1);
	if (!last?.data?.prev || last.data.undone) return null;
	await tx
		.update(activityLog)
		.set({ data: { ...last.data, undone: true } })
		.where(eq(activityLog.id, last.id));
	if (last.data.mailKey)
		await tx
			.update(emailJobs)
			.set({ doneAt: new Date(), lastError: "undone" })
			.where(and(eq(emailJobs.key, last.data.mailKey), isNull(emailJobs.sentAt)));
	return last.data.prev;
}
