/* Owner requests ("Ask an agent"): an owner asks up to a few approved agents to sell or rent out a
   home. Each agent accepts or declines; the owner chooses one. Agents who do not answer in time are
   marked "no reply", and the request shows in Admin, where staff ask other agents. */
import {
	bigint,
	boolean,
	index,
	integer,
	pgEnum,
	pgTable,
	serial,
	text,
	timestamp,
	unique,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { dealEnum, homeTypeEnum } from "./homes";
import { conversations } from "./people";

const at = (name: string) => timestamp(name, { withTimezone: true });

export const requestStatusEnum = pgEnum("request_status", ["open", "chosen", "cancelled"]);
export const contactByEnum = pgEnum("contact_by", ["whatsapp", "call", "email"]);
export const askStatusEnum = pgEnum("ask_status", [
	"waiting",
	"accepted",
	"declined",
	"no_reply",
	"chosen",
	"not_chosen",
]);

export const ownerRequests = pgTable(
	"owner_requests",
	{
		id: text("id")
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		/** the number in the reference IM-OR-0001 */
		number: serial("number").notNull().unique(),
		ownerId: text("owner_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		deal: dealEnum("deal").notNull(),
		type: homeTypeEnum("type").notNull(),
		district: text("district").notNull(),
		sector: text("sector").notNull(),
		beds: integer("beds").notNull().default(0),
		size: integer("size").notNull().default(0),
		/** whole Rwf; null when the owner is not sure */
		price: bigint("price", { mode: "number" }),
		upi: text("upi"),
		note: text("note").notNull().default(""),
		contactName: text("contact_name").notNull(),
		contactPhone: text("contact_phone").notNull().default(""),
		contactEmail: text("contact_email").notNull().default(""),
		contactBy: contactByEnum("contact_by").notNull().default("whatsapp"),
		livesAbroad: boolean("lives_abroad").notNull().default(false),
		status: requestStatusEnum("status").notNull().default("open"),
		/** agents who have not answered by then are marked "no reply" */
		replyBy: at("reply_by").notNull(),
		createdAt: at("created_at").defaultNow().notNull(),
		updatedAt: at("updated_at")
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
	},
	(t) => [
		index("owner_requests_owner_idx").on(t.ownerId, t.createdAt),
		index("owner_requests_status_idx").on(t.status, t.createdAt),
	],
);

/** one row for each agent asked */
export const ownerRequestAgents = pgTable(
	"owner_request_agents",
	{
		requestId: text("request_id")
			.notNull()
			.references(() => ownerRequests.id, { onDelete: "cascade" }),
		agentId: text("agent_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		status: askStatusEnum("status").notNull().default("waiting"),
		/** made when the agent accepts: the agent and the owner talk there */
		conversationId: text("conversation_id").references(() => conversations.id, {
			onDelete: "set null",
		}),
		/** staff added this agent after the first ones did not answer */
		addedBy: text("added_by").references(() => user.id, { onDelete: "set null" }),
		answeredAt: at("answered_at"),
		createdAt: at("created_at").defaultNow().notNull(),
	},
	(t) => [
		unique("owner_request_agents_uq").on(t.requestId, t.agentId),
		index("owner_request_agents_agent_idx").on(t.agentId, t.status),
	],
);
