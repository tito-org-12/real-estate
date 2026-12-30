/* Saved searches and notifications. A saved search keeps the search page's filters; a job sends the
   new homes that match, straight away (every few minutes), each day or each week. Every email the
   queue sends also writes a notification for the bell, even when that kind of email is switched off. */
import { index, jsonb, pgEnum, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth";

const at = (name: string) => timestamp(name, { withTimezone: true });

export const searchEveryEnum = pgEnum("search_every", ["instant", "daily", "weekly", "never"]);

export const savedSearches = pgTable(
	"saved_searches",
	{
		id: text("id")
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		name: text("name").notNull(),
		/** the search filters, as homes.search takes them */
		filters: jsonb("filters").$type<Record<string, unknown>>().notNull(),
		every: searchEveryEnum("every").notNull().default("daily"),
		/** homes that went live after this were not sent yet */
		lastSentAt: at("last_sent_at").defaultNow().notNull(),
		createdAt: at("created_at").defaultNow().notNull(),
	},
	(t) => [
		index("saved_searches_user_idx").on(t.userId),
		index("saved_searches_due_idx").on(t.every, t.lastSentAt),
	],
);

export const notifications = pgTable(
	"notifications",
	{
		id: serial("id").primaryKey(),
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		kind: text("kind").notNull(),
		text: text("text").notNull(),
		/** a path on the website, such as /dashboard/enquiries */
		link: text("link").notNull().default(""),
		readAt: at("read_at"),
		createdAt: at("created_at").defaultNow().notNull(),
	},
	(t) => [index("notifications_user_idx").on(t.userId, t.createdAt)],
);
