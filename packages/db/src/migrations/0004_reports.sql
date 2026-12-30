CREATE TYPE "public"."report_action" AS ENUM('none', 'hide_home', 'suspend_user');--> statement-breakpoint
CREATE TYPE "public"."report_level" AS ENUM('urgent', 'normal');--> statement-breakpoint
CREATE TYPE "public"."report_reason" AS ENUM('different_home', 'money_first', 'gone', 'wrong_details', 'rude', 'spam', 'other');--> statement-breakpoint
CREATE TYPE "public"."report_state" AS ENUM('open', 'closed');--> statement-breakpoint
CREATE TABLE "reports" (
	"id" text PRIMARY KEY NOT NULL,
	"number" serial NOT NULL,
	"home_id" text,
	"user_id" text,
	"subject" text NOT NULL,
	"reason" "report_reason" NOT NULL,
	"details" text DEFAULT '' NOT NULL,
	"by_user_id" text,
	"level" "report_level" NOT NULL,
	"state" "report_state" DEFAULT 'open' NOT NULL,
	"action" "report_action",
	"note" text,
	"closed_by" text,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reports_number_unique" UNIQUE("number")
);
--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_home_id_homes_id_fk" FOREIGN KEY ("home_id") REFERENCES "public"."homes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_by_user_id_user_id_fk" FOREIGN KEY ("by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_closed_by_user_id_fk" FOREIGN KEY ("closed_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "reports_state_idx" ON "reports" USING btree ("state","level","created_at");--> statement-breakpoint
CREATE INDEX "reports_home_idx" ON "reports" USING btree ("home_id");--> statement-breakpoint
CREATE INDEX "reports_user_idx" ON "reports" USING btree ("user_id");