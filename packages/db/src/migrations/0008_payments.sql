CREATE TYPE "public"."pay_method" AS ENUM('mtn', 'airtel', 'bank');--> statement-breakpoint
CREATE TYPE "public"."pay_status" AS ENUM('waiting', 'paid', 'failed');--> statement-breakpoint
CREATE TYPE "public"."pay_what" AS ENUM('plan', 'promote');--> statement-breakpoint
CREATE TABLE "payments" (
	"id" text PRIMARY KEY NOT NULL,
	"number" serial NOT NULL,
	"user_id" text NOT NULL,
	"what" "pay_what" NOT NULL,
	"home_id" text,
	"label" text NOT NULL,
	"amount" integer NOT NULL,
	"method" "pay_method" NOT NULL,
	"payer_ref" text,
	"status" "pay_status" DEFAULT 'waiting' NOT NULL,
	"note" text,
	"recorded_by" text,
	"paid_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payments_number_unique" UNIQUE("number")
);
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "pay_by" text;--> statement-breakpoint
ALTER TABLE "homes" ADD COLUMN "promoted_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_home_id_homes_id_fk" FOREIGN KEY ("home_id") REFERENCES "public"."homes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_recorded_by_user_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "payments_ref_unique" ON "payments" USING btree ("method","payer_ref");--> statement-breakpoint
CREATE INDEX "payments_user_idx" ON "payments" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "payments_status_idx" ON "payments" USING btree ("status","created_at");