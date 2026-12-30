/* What people do with homes: save them, ask about them, write, and visit. */
import { relations, sql } from "drizzle-orm";
import {
	index,
	pgEnum,
	pgTable,
	primaryKey,
	text,
	timestamp,
	unique,
	uniqueIndex,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { homes } from "./homes";

const at = (name: string) => timestamp(name, { withTimezone: true });

export const savedHomes = pgTable(
	"saved_homes",
	{
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		homeId: text("home_id")
			.notNull()
			.references(() => homes.id, { onDelete: "cascade" }),
		createdAt: at("created_at").defaultNow().notNull(),
	},
	(t) => [primaryKey({ columns: [t.userId, t.homeId] })],
);

export const stageEnum = pgEnum("enquiry_stage", [
	"new",
	"contacted",
	"visit",
	"offer",
	"closed",
]);

/** one for each buyer and home: made by the first message or visit request */
export const enquiries = pgTable(
	"enquiries",
	{
		id: text("id")
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		homeId: text("home_id")
			.notNull()
			.references(() => homes.id, { onDelete: "cascade" }),
		buyerId: text("buyer_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		stage: stageEnum("stage").notNull().default("new"),
		/** in an agency: the agent the manager gave it to */
		agentId: text("agent_id").references(() => user.id, { onDelete: "set null" }),
		/** the owner's own note; the buyer never sees it */
		note: text("note").notNull().default(""),
		createdAt: at("created_at").defaultNow().notNull(),
		updatedAt: at("updated_at")
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
	},
	(t) => [
		unique("enquiries_home_buyer_uq").on(t.homeId, t.buyerId),
		index("enquiries_buyer_idx").on(t.buyerId),
	],
);

/** two people, about one home or none. a is the one who started it */
export const conversations = pgTable(
	"conversations",
	{
		id: text("id")
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		homeId: text("home_id").references(() => homes.id, {
			onDelete: "set null",
		}),
		aId: text("a_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		bId: text("b_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		aReadAt: at("a_read_at"),
		bReadAt: at("b_read_at"),
		lastMessageAt: at("last_message_at").defaultNow().notNull(),
		createdAt: at("created_at").defaultNow().notNull(),
	},
	(t) => [
		unique("conversations_pair_uq")
			.on(t.homeId, t.aId, t.bId)
			.nullsNotDistinct(),
		index("conversations_a_idx").on(t.aId, t.lastMessageAt),
		index("conversations_b_idx").on(t.bId, t.lastMessageAt),
	],
);

export const messages = pgTable(
	"messages",
	{
		/** made by the browser, so a message sent twice is kept once */
		id: text("id").primaryKey(),
		conversationId: text("conversation_id")
			.notNull()
			.references(() => conversations.id, { onDelete: "cascade" }),
		senderId: text("sender_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		body: text("body").notNull(),
		createdAt: at("created_at").defaultNow().notNull(),
	},
	(t) => [index("messages_conversation_idx").on(t.conversationId, t.createdAt)],
);

export const visitStatusEnum = pgEnum("visit_status", [
	"requested",
	"confirmed",
	"done",
	"cancelled",
]);

export const visits = pgTable(
	"visits",
	{
		/** made by the browser */
		id: text("id").primaryKey(),
		homeId: text("home_id")
			.notNull()
			.references(() => homes.id, { onDelete: "cascade" }),
		buyerId: text("buyer_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		hostId: text("host_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		/** the time of the visit; shown in Kigali time (UTC+2) */
		startsAt: at("starts_at").notNull(),
		status: visitStatusEnum("status").notNull().default("requested"),
		createdAt: at("created_at").defaultNow().notNull(),
		updatedAt: at("updated_at")
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
	},
	(t) => [
		// one confirmed visit for a home at one time
		uniqueIndex("visits_one_confirmed_idx")
			.on(t.homeId, t.startsAt)
			.where(sql`${t.status} = 'confirmed'`),
		index("visits_buyer_idx").on(t.buyerId, t.startsAt),
		index("visits_host_idx").on(t.hostId, t.startsAt),
	],
);

export const enquiriesRelations = relations(enquiries, ({ one }) => ({
	home: one(homes, { fields: [enquiries.homeId], references: [homes.id] }),
	buyer: one(user, { fields: [enquiries.buyerId], references: [user.id] }),
}));

export const conversationsRelations = relations(
	conversations,
	({ one, many }) => ({
		home: one(homes, {
			fields: [conversations.homeId],
			references: [homes.id],
		}),
		a: one(user, {
			fields: [conversations.aId],
			references: [user.id],
			relationName: "conversation_a",
		}),
		b: one(user, {
			fields: [conversations.bId],
			references: [user.id],
			relationName: "conversation_b",
		}),
		messages: many(messages),
	}),
);

export const messagesRelations = relations(messages, ({ one }) => ({
	conversation: one(conversations, {
		fields: [messages.conversationId],
		references: [conversations.id],
	}),
}));

export const visitsRelations = relations(visits, ({ one }) => ({
	home: one(homes, { fields: [visits.homeId], references: [homes.id] }),
	buyer: one(user, {
		fields: [visits.buyerId],
		references: [user.id],
		relationName: "visit_buyer",
	}),
	host: one(user, {
		fields: [visits.hostId],
		references: [user.id],
		relationName: "visit_host",
	}),
}));
