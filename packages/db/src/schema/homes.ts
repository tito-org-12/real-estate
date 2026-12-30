/* Homes, their photos, waiting edits and daily counts. Prices are whole Rwf (no cents) in bigint:
   a 32-bit number stops at Rwf 2,147,483,647, below many houses for sale. */
import { relations, sql } from "drizzle-orm";
import {
	bigint,
	boolean,
	date,
	doublePrecision,
	index,
	integer,
	jsonb,
	pgEnum,
	pgTable,
	primaryKey,
	text,
	timestamp,
	uniqueIndex,
} from "drizzle-orm/pg-core";
import { user } from "./auth";

export const dealEnum = pgEnum("deal", ["sale", "rent"]);
export const homeTypeEnum = pgEnum("home_type", [
	"house",
	"apartment",
	"land",
	"commercial",
]);
/** the rules for moving between these are in packages/api/src/homes/status.ts */
export const homeStatusEnum = pgEnum("home_status", [
	"in_review",
	"live",
	"needs_changes",
	"paused",
	"hidden",
	"sold",
	"rented",
]);

const money = (name: string) => bigint(name, { mode: "number" });
const at = (name: string) => timestamp(name, { withTimezone: true });

export const homes = pgTable(
	"homes",
	{
		/** made by the browser (a UUID), so sending the form twice makes one home */
		id: text("id").primaryKey(),
		ownerId: text("owner_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		/** set when an approved agent listed it: the public page shows the agent's profile and phone */
		agentId: text("agent_id").references(() => user.id, { onDelete: "set null" }),
		title: text("title").notNull(),
		deal: dealEnum("deal").notNull(),
		type: homeTypeEnum("type").notNull(),
		district: text("district").notNull(),
		sector: text("sector").notNull(),
		/** whole Rwf; for rent, a month */
		price: money("price").notNull(),
		/** the price before the last drop, shown as "Was" */
		wasPrice: money("was_price"),
		priceOnRequest: boolean("price_on_request").notNull().default(false),
		deposit: money("deposit"),
		beds: integer("beds").notNull().default(0),
		baths: integer("baths").notNull().default(0),
		/** square metres */
		size: integer("size").notNull().default(0),
		furnished: boolean("furnished").notNull().default(false),
		garden: boolean("garden").notNull().default(false),
		/** the land parcel number; never sent to the public */
		upi: text("upi"),
		description: text("description").notNull().default(""),
		status: homeStatusEnum("status").notNull().default("in_review"),
		/** what the person must change, when sent back */
		reason: text("reason"),
		/** staff matched the parcel number and owner with the land title */
		titleChecked: boolean("title_checked").notNull().default(false),
		/** the point the owner chose; private */
		lat: doublePrecision("lat").notNull(),
		lng: doublePrecision("lng").notNull(),
		/** moved 200 to 400 m once, when the point is set; the only point the public sees */
		publicLat: doublePrecision("public_lat").notNull(),
		publicLng: doublePrecision("public_lng").notNull(),
		/** goes up with every change, so two people cannot overwrite each other */
		version: integer("version").notNull().default(1),
		liveAt: at("live_at"),
		/** shows first in search until then (a promote payment staff marked paid) */
		promotedUntil: at("promoted_until"),
		createdAt: at("created_at").defaultNow().notNull(),
		updatedAt: at("updated_at")
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
	},
	(t) => [
		index("homes_owner_idx").on(t.ownerId),
		index("homes_agent_idx").on(t.agentId),
		index("homes_search_new_idx").on(t.status, t.deal, t.liveAt),
		index("homes_search_price_idx").on(t.status, t.deal, t.price),
		index("homes_place_idx").on(t.district, t.sector),
		index("homes_queue_idx").on(t.status, t.createdAt),
		// needs the pg_trgm extension, made at the top of the first migration
		index("homes_title_trgm_idx").using("gin", sql`${t.title} gin_trgm_ops`),
	],
);

/** an edit to a live home, waiting for the check; the live version stays until then */
export const homeChanges = pgTable(
	"home_changes",
	{
		id: text("id")
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		homeId: text("home_id")
			.notNull()
			.references(() => homes.id, { onDelete: "cascade" }),
		/** the new fields, and the new photo list */
		data: jsonb("data").$type<Record<string, unknown>>().notNull(),
		state: text("state", { enum: ["open", "applied", "rejected"] })
			.notNull()
			.default("open"),
		createdAt: at("created_at").defaultNow().notNull(),
	},
	(t) => [
		uniqueIndex("home_changes_one_open_idx")
			.on(t.homeId)
			.where(sql`${t.state} = 'open'`),
	],
);

export const homePhotos = pgTable(
	"home_photos",
	{
		id: text("id")
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		homeId: text("home_id")
			.notNull()
			.references(() => homes.id, { onDelete: "cascade" }),
		/** Cloudinary public id */
		publicId: text("public_id").notNull(),
		/** 0 is the cover */
		position: integer("position").notNull(),
		alt: text("alt").notNull().default(""),
		createdAt: at("created_at").defaultNow().notNull(),
	},
	(t) => [index("home_photos_home_idx").on(t.homeId, t.position)],
);

/** counts for each home and day: views, and clicks on WhatsApp, call and "Show number" */
export const homeStats = pgTable(
	"home_stats",
	{
		homeId: text("home_id")
			.notNull()
			.references(() => homes.id, { onDelete: "cascade" }),
		day: date("day", { mode: "string" }).notNull(),
		kind: text("kind", {
			enum: ["view", "whatsapp", "call", "number"],
		}).notNull(),
		count: integer("count").notNull().default(0),
	},
	(t) => [primaryKey({ columns: [t.homeId, t.day, t.kind] })],
);

export const homesRelations = relations(homes, ({ one, many }) => ({
	owner: one(user, { fields: [homes.ownerId], references: [user.id] }),
	photos: many(homePhotos),
	changes: many(homeChanges),
}));

export const homePhotosRelations = relations(homePhotos, ({ one }) => ({
	home: one(homes, { fields: [homePhotos.homeId], references: [homes.id] }),
}));

export const homeChangesRelations = relations(homeChanges, ({ one }) => ({
	home: one(homes, { fields: [homeChanges.homeId], references: [homes.id] }),
}));
