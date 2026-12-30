CREATE TYPE "public"."guide_cat" AS ENUM('buying', 'selling', 'renting');--> statement-breakpoint
CREATE TYPE "public"."guide_status" AS ENUM('draft', 'published');--> statement-breakpoint
CREATE TYPE "public"."guide_to" AS ENUM('search-buy', 'search-rent', 'list-your-home');--> statement-breakpoint
CREATE TABLE "guides" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"cat" "guide_cat" NOT NULL,
	"excerpt" text DEFAULT '' NOT NULL,
	"cover" text DEFAULT '' NOT NULL,
	"to" "guide_to" DEFAULT 'search-buy' NOT NULL,
	"cta" text DEFAULT 'Search homes' NOT NULL,
	"parts" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" "guide_status" DEFAULT 'draft' NOT NULL,
	"author_id" text,
	"author_name" text DEFAULT '' NOT NULL,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "guides_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "guides" ADD CONSTRAINT "guides_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "guides_status_idx" ON "guides" USING btree ("status","published_at");