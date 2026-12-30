/* Agents and agencies. An agent applies, staff check the national ID, and an approved agent shows in
   the public list. An approved agent can set up an agency and invite other agents by email. */
import { relations } from "drizzle-orm";
import {
	index,
	integer,
	pgEnum,
	pgTable,
	text,
	timestamp,
	unique,
} from "drizzle-orm/pg-core";
import { user } from "./auth";

const at = (name: string) => timestamp(name, { withTimezone: true });

export const agentStatusEnum = pgEnum("agent_status", ["applied", "approved", "suspended"]);
/** the kind of homes an agent works with; "all" when they take any */
export const agentSpecEnum = pgEnum("agent_spec", ["house", "apartment", "land", "commercial", "all"]);

export const agents = pgTable(
	"agents",
	{
		userId: text("user_id")
			.primaryKey()
			.references(() => user.id, { onDelete: "cascade" }),
		/** the address of the public profile, /agents/<slug>; made from the name, unique */
		slug: text("slug").notNull().unique(),
		status: agentStatusEnum("status").notNull().default("applied"),
		/** the name shown on the profile (the account name can differ) */
		name: text("name").notNull(),
		/** public on purpose: agents publish it */
		phone: text("phone").notNull(),
		/** Kigali, Musanze, Rubavu or Nationwide */
		market: text("market").notNull(),
		/** the agency named in the application; "Independent" when they work alone */
		agencyName: text("agency_name").notNull(),
		spec: agentSpecEnum("spec").notNull().default("all"),
		years: integer("years").notNull().default(0),
		areas: text("areas").notNull().default(""),
		langs: text("langs").notNull().default(""),
		about: text("about").notNull().default(""),
		/** private: only staff see these (law 058/2021 on personal data) */
		nationalId: text("national_id"),
		/** a private Cloudinary upload; staff open it through a link signed for 10 minutes */
		idPhotoId: text("id_photo_id"),
		/** why staff suspended the agent, or sent the application back */
		reason: text("reason"),
		approvedBy: text("approved_by").references(() => user.id, { onDelete: "set null" }),
		approvedAt: at("approved_at"),
		createdAt: at("created_at").defaultNow().notNull(),
		updatedAt: at("updated_at")
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
	},
	(t) => [index("agents_status_idx").on(t.status, t.createdAt)],
);

export const agencies = pgTable("agencies", {
	id: text("id")
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	/** the agent who set it up; one agency each */
	managerId: text("manager_id")
		.notNull()
		.unique()
		.references(() => user.id, { onDelete: "cascade" }),
	name: text("name").notNull(),
	/** company number */
	tin: text("tin").notNull().default(""),
	address: text("address").notNull().default(""),
	about: text("about").notNull().default(""),
	createdAt: at("created_at").defaultNow().notNull(),
});

export const memberRoleEnum = pgEnum("member_role", ["manager", "agent"]);
export const memberStatusEnum = pgEnum("member_status", ["invited", "active", "paused"]);

export const agencyMembers = pgTable(
	"agency_members",
	{
		id: text("id")
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		agencyId: text("agency_id")
			.notNull()
			.references(() => agencies.id, { onDelete: "cascade" }),
		/** empty until the invite is accepted */
		userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
		name: text("name").notNull(),
		email: text("email").notNull(),
		role: memberRoleEnum("role").notNull().default("agent"),
		status: memberStatusEnum("status").notNull().default("invited"),
		/** SHA-256 of the invite token; cleared when it is used, so a link works once */
		tokenHash: text("token_hash").unique(),
		expiresAt: at("expires_at"),
		createdAt: at("created_at").defaultNow().notNull(),
	},
	(t) => [
		unique("agency_members_email_uq").on(t.agencyId, t.email),
		// a person is in one agency at most
		unique("agency_members_user_uq").on(t.userId),
		index("agency_members_agency_idx").on(t.agencyId),
	],
);

export const agentsRelations = relations(agents, ({ one }) => ({
	user: one(user, { fields: [agents.userId], references: [user.id] }),
}));
