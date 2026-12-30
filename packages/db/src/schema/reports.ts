/* Reports from people: a home that looks wrong, or a person in a conversation. Staff close each one,
   with no action, by hiding the home, or by suspending the person. Who sent it is kept for staff only;
   a visitor who is signed out is not recorded (their address is only counted, in memory, to limit them). */
import { index, pgEnum, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { homes } from "./homes";

const at = (name: string) => timestamp(name, { withTimezone: true });

export const reportReasonEnum = pgEnum("report_reason", [
	"different_home",
	"money_first",
	"gone",
	"wrong_details",
	"rude",
	"spam",
	"other",
]);
export const reportLevelEnum = pgEnum("report_level", ["urgent", "normal"]);
export const reportStateEnum = pgEnum("report_state", ["open", "closed"]);
export const reportActionEnum = pgEnum("report_action", ["none", "hide_home", "suspend_user"]);

export const reports = pgTable(
	"reports",
	{
		id: text("id")
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		/** shown as RP-0001 */
		number: serial("number").notNull().unique(),
		/** a report is about a home or about a person; one of the two is set */
		homeId: text("home_id").references(() => homes.id, { onDelete: "set null" }),
		userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
		/** kept when the home is deleted, so the report still reads */
		subject: text("subject").notNull(),
		reason: reportReasonEnum("reason").notNull(),
		details: text("details").notNull().default(""),
		byUserId: text("by_user_id").references(() => user.id, { onDelete: "set null" }),
		level: reportLevelEnum("level").notNull(),
		state: reportStateEnum("state").notNull().default("open"),
		action: reportActionEnum("action"),
		/** staff's words when they closed it */
		note: text("note"),
		closedBy: text("closed_by").references(() => user.id, { onDelete: "set null" }),
		closedAt: at("closed_at"),
		createdAt: at("created_at").defaultNow().notNull(),
	},
	(t) => [
		index("reports_state_idx").on(t.state, t.level, t.createdAt),
		index("reports_home_idx").on(t.homeId),
		index("reports_user_idx").on(t.userId),
	],
);
