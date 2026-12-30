/* The activity log (Team activity in Admin) and the email queue. */
import { sql } from "drizzle-orm";
import {
	index,
	integer,
	jsonb,
	pgTable,
	serial,
	text,
	timestamp,
} from "drizzle-orm/pg-core";
import { user } from "./auth";

const at = (name: string) => timestamp(name, { withTimezone: true });

/** who did what; kept for Team activity and for disputes */
export const activityLog = pgTable(
	"activity_log",
	{
		id: serial("id").primaryKey(),
		actorId: text("actor_id").references(() => user.id, {
			onDelete: "set null",
		}),
		/** e.g. home.approved, user.suspended */
		action: text("action").notNull(),
		subjectId: text("subject_id"),
		/** the line people read, e.g. "The Glass Ridge is now live" */
		text: text("text").notNull(),
		/** for Undo: the values before the change, the email it queued, and whether it was undone */
		data: jsonb("data").$type<{
			prev?: Record<string, unknown>;
			mailKey?: string;
			undone?: boolean;
		}>(),
		createdAt: at("created_at").defaultNow().notNull(),
	},
	(t) => [
		index("activity_log_created_idx").on(t.createdAt),
		index("activity_log_subject_idx").on(t.subjectId, t.createdAt),
	],
);

/**
 * Emails to send. A job runner in apps/server sends what is due each minute; the email is written
 * at sending time from kind and data, so a job can still decide not to send (the message was read).
 */
export const emailJobs = pgTable(
	"email_jobs",
	{
		id: serial("id").primaryKey(),
		/** the same key is queued once (and Resend sends it once) */
		key: text("key").notNull().unique(),
		toUserId: text("to_user_id").references(() => user.id, {
			onDelete: "cascade",
		}),
		kind: text("kind").notNull(),
		data: jsonb("data").$type<Record<string, unknown>>().notNull(),
		sendAfter: at("send_after").defaultNow().notNull(),
		sentAt: at("sent_at"),
		/** given up, cancelled (Undo) or not needed any more */
		doneAt: at("done_at"),
		attempts: integer("attempts").notNull().default(0),
		lastError: text("last_error"),
		createdAt: at("created_at").defaultNow().notNull(),
	},
	(t) => [
		index("email_jobs_due_idx")
			.on(t.sendAfter)
			.where(sql`${t.sentAt} is null and ${t.doneAt} is null`),
	],
);
