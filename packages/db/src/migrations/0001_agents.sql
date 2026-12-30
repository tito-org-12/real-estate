CREATE TYPE "public"."agent_spec" AS ENUM('house', 'apartment', 'land', 'commercial', 'all');--> statement-breakpoint
CREATE TYPE "public"."agent_status" AS ENUM('applied', 'approved', 'suspended');--> statement-breakpoint
CREATE TYPE "public"."member_role" AS ENUM('manager', 'agent');--> statement-breakpoint
CREATE TYPE "public"."member_status" AS ENUM('invited', 'active', 'paused');--> statement-breakpoint
CREATE TABLE "agencies" (
	"id" text PRIMARY KEY NOT NULL,
	"manager_id" text NOT NULL,
	"name" text NOT NULL,
	"tin" text DEFAULT '' NOT NULL,
	"address" text DEFAULT '' NOT NULL,
	"about" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "agencies_manager_id_unique" UNIQUE("manager_id")
);
--> statement-breakpoint
CREATE TABLE "agency_members" (
	"id" text PRIMARY KEY NOT NULL,
	"agency_id" text NOT NULL,
	"user_id" text,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"role" "member_role" DEFAULT 'agent' NOT NULL,
	"status" "member_status" DEFAULT 'invited' NOT NULL,
	"token_hash" text,
	"expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "agency_members_token_hash_unique" UNIQUE("token_hash"),
	CONSTRAINT "agency_members_email_uq" UNIQUE("agency_id","email"),
	CONSTRAINT "agency_members_user_uq" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "agents" (
	"user_id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"status" "agent_status" DEFAULT 'applied' NOT NULL,
	"name" text NOT NULL,
	"phone" text NOT NULL,
	"market" text NOT NULL,
	"agency_name" text NOT NULL,
	"spec" "agent_spec" DEFAULT 'all' NOT NULL,
	"years" integer DEFAULT 0 NOT NULL,
	"areas" text DEFAULT '' NOT NULL,
	"langs" text DEFAULT '' NOT NULL,
	"about" text DEFAULT '' NOT NULL,
	"national_id" text NOT NULL,
	"id_photo_id" text,
	"reason" text,
	"approved_by" text,
	"approved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "agents_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "homes" ADD COLUMN "agent_id" text;--> statement-breakpoint
ALTER TABLE "enquiries" ADD COLUMN "agent_id" text;--> statement-breakpoint
ALTER TABLE "agencies" ADD CONSTRAINT "agencies_manager_id_user_id_fk" FOREIGN KEY ("manager_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agency_members" ADD CONSTRAINT "agency_members_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "public"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agency_members" ADD CONSTRAINT "agency_members_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents" ADD CONSTRAINT "agents_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agents" ADD CONSTRAINT "agents_approved_by_user_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "agency_members_agency_idx" ON "agency_members" USING btree ("agency_id");--> statement-breakpoint
CREATE INDEX "agents_status_idx" ON "agents" USING btree ("status","created_at");--> statement-breakpoint
ALTER TABLE "homes" ADD CONSTRAINT "homes_agent_id_user_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_agent_id_user_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "homes_agent_idx" ON "homes" USING btree ("agent_id");