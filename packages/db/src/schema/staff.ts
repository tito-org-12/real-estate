/* Admin's own tables: staff invites, the site settings, and two-step sign-in for staff. */
import { integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { session, staffRoleEnum, user } from "./auth";

const at = (name: string) => timestamp(name, { withTimezone: true });

/** a staff role for an email address with no account yet; given at the first sign-in (packages/auth) */
export const staffInvites = pgTable("staff_invites", {
	/** lower case */
	email: text("email").primaryKey(),
	name: text("name").notNull().default(""),
	role: staffRoleEnum("role").notNull(),
	invitedBy: text("invited_by").references(() => user.id, { onDelete: "set null" }),
	createdAt: at("created_at").defaultNow().notNull(),
});

/** one row (id 1): the rules in Admin settings, checked by packages/api/src/lib/settings.ts */
export const settings = pgTable("settings", {
	id: integer("id").primaryKey().default(1),
	data: jsonb("data").$type<Record<string, unknown>>().notNull().default({}),
	updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
	updatedAt: at("updated_at").defaultNow().notNull(),
});

/** a staff member's authenticator app. The secret is encrypted with BETTER_AUTH_SECRET */
export const twoStep = pgTable("two_step", {
	userId: text("user_id")
		.primaryKey()
		.references(() => user.id, { onDelete: "cascade" }),
	secret: text("secret").notNull(),
	/** null until the first code is right */
	confirmedAt: at("confirmed_at"),
	/** the last 30-second step used, so a code works once */
	lastStep: integer("last_step").notNull().default(0),
	createdAt: at("created_at").defaultNow().notNull(),
});

/** sessions where the staff member gave a code; ends with the session */
export const twoStepSessions = pgTable("two_step_sessions", {
	sessionId: text("session_id")
		.primaryKey()
		.references(() => session.id, { onDelete: "cascade" }),
	at: at("at").defaultNow().notNull(),
});
