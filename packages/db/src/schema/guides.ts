/* Guides: plain advice written in Admin. A draft never shows on the website. */
import { index, jsonb, pgEnum, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "./auth";

const at = (name: string) => timestamp(name, { withTimezone: true });

export const guideCatEnum = pgEnum("guide_cat", ["buying", "selling", "renting"]);
export const guideStatusEnum = pgEnum("guide_status", ["draft", "published"]);
export const guideToEnum = pgEnum("guide_to", ["search-buy", "search-rent", "list-your-home"]);

export const guides = pgTable(
	"guides",
	{
		id: text("id")
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		/** the address, /guides/<slug>; kept when the title changes after it was published */
		slug: text("slug").notNull().unique(),
		title: text("title").notNull(),
		cat: guideCatEnum("cat").notNull(),
		excerpt: text("excerpt").notNull().default(""),
		/** a Cloudinary public id (imitungo/guides/...), or the name of a photo in apps/web/public/photos */
		cover: text("cover").notNull().default(""),
		/** the button under the guide */
		to: guideToEnum("to").notNull().default("search-buy"),
		cta: text("cta").notNull().default("Search homes"),
		parts: jsonb("parts").$type<{ h: string; t: string }[]>().notNull().default([]),
		status: guideStatusEnum("status").notNull().default("draft"),
		authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
		authorName: text("author_name").notNull().default(""),
		publishedAt: at("published_at"),
		createdAt: at("created_at").defaultNow().notNull(),
		updatedAt: at("updated_at")
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
	},
	(t) => [index("guides_status_idx").on(t.status, t.publishedAt)],
);
