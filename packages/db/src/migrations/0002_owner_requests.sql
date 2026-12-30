CREATE TYPE "public"."ask_status" AS ENUM('waiting', 'accepted', 'declined', 'no_reply', 'chosen', 'not_chosen');--> statement-breakpoint
CREATE TYPE "public"."contact_by" AS ENUM('whatsapp', 'call', 'email');--> statement-breakpoint
CREATE TYPE "public"."request_status" AS ENUM('open', 'chosen', 'cancelled');--> statement-breakpoint
CREATE TABLE "owner_request_agents" (
	"request_id" text NOT NULL,
	"agent_id" text NOT NULL,
	"status" "ask_status" DEFAULT 'waiting' NOT NULL,
	"conversation_id" text,
	"added_by" text,
	"answered_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "owner_request_agents_uq" UNIQUE("request_id","agent_id")
);
--> statement-breakpoint
CREATE TABLE "owner_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"number" serial NOT NULL,
	"owner_id" text NOT NULL,
	"deal" "deal" NOT NULL,
	"type" "home_type" NOT NULL,
	"district" text NOT NULL,
	"sector" text NOT NULL,
	"beds" integer DEFAULT 0 NOT NULL,
	"size" integer DEFAULT 0 NOT NULL,
	"price" bigint,
	"upi" text,
	"note" text DEFAULT '' NOT NULL,
	"contact_name" text NOT NULL,
	"contact_phone" text DEFAULT '' NOT NULL,
	"contact_email" text DEFAULT '' NOT NULL,
	"contact_by" "contact_by" DEFAULT 'whatsapp' NOT NULL,
	"lives_abroad" boolean DEFAULT false NOT NULL,
	"status" "request_status" DEFAULT 'open' NOT NULL,
	"reply_by" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "owner_requests_number_unique" UNIQUE("number")
);
--> statement-breakpoint
ALTER TABLE "owner_request_agents" ADD CONSTRAINT "owner_request_agents_request_id_owner_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."owner_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "owner_request_agents" ADD CONSTRAINT "owner_request_agents_agent_id_user_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "owner_request_agents" ADD CONSTRAINT "owner_request_agents_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "owner_request_agents" ADD CONSTRAINT "owner_request_agents_added_by_user_id_fk" FOREIGN KEY ("added_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "owner_requests" ADD CONSTRAINT "owner_requests_owner_id_user_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "owner_request_agents_agent_idx" ON "owner_request_agents" USING btree ("agent_id","status");--> statement-breakpoint
CREATE INDEX "owner_requests_owner_idx" ON "owner_requests" USING btree ("owner_id","created_at");--> statement-breakpoint
CREATE INDEX "owner_requests_status_idx" ON "owner_requests" USING btree ("status","created_at");