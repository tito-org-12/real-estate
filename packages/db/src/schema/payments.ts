/* Payments, recorded by staff: Imitungo Market takes no money online yet. A person pays by MoMo or
   bank and staff type the payer's transaction reference, which is unique for each way to pay, so the
   same payment cannot be recorded twice. Promoting a home starts as a waiting payment. */
import { index, integer, pgEnum, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { homes } from "./homes";

const at = (name: string) => timestamp(name, { withTimezone: true });

export const payMethodEnum = pgEnum("pay_method", ["mtn", "airtel", "bank"]);
export const payWhatEnum = pgEnum("pay_what", ["plan", "promote"]);
export const payStatusEnum = pgEnum("pay_status", ["waiting", "paid", "failed"]);

export const payments = pgTable(
	"payments",
	{
		id: text("id")
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		/** shown as PAY-0001 */
		number: serial("number").notNull().unique(),
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "restrict" }),
		what: payWhatEnum("what").notNull(),
		/** the home promoted */
		homeId: text("home_id").references(() => homes.id, { onDelete: "set null" }),
		/** what it is for, in words: "Agent plan, September 2026" */
		label: text("label").notNull(),
		/** whole Rwf */
		amount: integer("amount").notNull(),
		method: payMethodEnum("method").notNull(),
		/** the MoMo or bank transaction reference the payer gives */
		payerRef: text("payer_ref"),
		status: payStatusEnum("status").notNull().default("waiting"),
		note: text("note"),
		recordedBy: text("recorded_by").references(() => user.id, { onDelete: "set null" }),
		paidAt: at("paid_at"),
		createdAt: at("created_at").defaultNow().notNull(),
		updatedAt: at("updated_at")
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
	},
	(t) => [
		uniqueIndex("payments_ref_unique").on(t.method, t.payerRef),
		index("payments_user_idx").on(t.userId, t.createdAt),
		index("payments_status_idx").on(t.status, t.createdAt),
	],
);
