/* Plan and payments in the dashboard, and the staff side in Admin payments. No money moves through
   Imitungo Market: people pay by MoMo or bank, and staff record it. Promoting a home makes a waiting
   payment; once staff mark it paid, the home shows first in search for PROMOTE.days. */
import type { Tx } from "@my-better-t-app/db";
import { agencyMembers, agencies, homes, ownerRequestAgents, payments, user } from "@my-better-t-app/db/schema";
import { and, desc, eq, gte, ilike, inArray, isNotNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import { protectedProcedure, staffProcedure } from "../index";
import { cannot, isUnique, likeText, notFound } from "../lib/errors";
import { limit } from "../lib/limit";
import { log } from "../lib/log";
import { queueMail } from "../lib/mail";
import { getSettings } from "../lib/settings";
import { PAY_METHODS, PLANS, PROMOTE } from "../plans";
import { approvedAgent } from "./agents";
import { teamOf } from "./agency";

const id = z.string().max(64);
const method = z.enum(PAY_METHODS);
export const payRef = (n: number) => `PAY-${String(n).padStart(4, "0")}`;
const startOfMonth = () => {
	const d = new Date();
	return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
};

/** a refused unique reference reads as a sentence */
async function saving<T>(fn: () => Promise<T>) {
	try {
		return await fn();
	} catch (e) {
		if (isUnique(e)) throw cannot("This transaction reference is already recorded for another payment.");
		throw e;
	}
}

/** set the promotion going from now, or add the days to one still running */
async function promote(tx: Tx, homeId: string) {
	await tx
		.update(homes)
		.set({
			promotedUntil: sql`greatest(coalesce(${homes.promotedUntil}, now()), now()) + make_interval(days => ${PROMOTE.days})`,
		})
		.where(eq(homes.id, homeId));
}

export const planRouter = {
	/** my plan, what I use against its limits, how I pay, and my payments */
	mine: protectedProcedure.handler(async ({ context: { db, me } }) => {
		const [s, agent, agency, u] = await Promise.all([
			getSettings(db),
			approvedAgent(db, me.id),
			db.query.agencies.findFirst({ where: eq(agencies.managerId, me.id), columns: { id: true } }),
			db.query.user.findFirst({ where: eq(user.id, me.id), columns: { payBy: true } }),
		]);
		const kind = agency ? "agency" : agent ? "agent" : null;
		let use: { homes: number; requests?: number; agents?: number } = { homes: 0 };
		if (kind === "agent") {
			const [h, r] = await Promise.all([
				db.$count(homes, and(eq(homes.agentId, me.id), eq(homes.status, "live"))),
				db.$count(ownerRequestAgents, and(eq(ownerRequestAgents.agentId, me.id), gte(ownerRequestAgents.createdAt, startOfMonth()))),
			]);
			use = { homes: h, requests: r };
		}
		if (kind === "agency" && agency) {
			const team = await teamOf(db, me.id);
			const [h, a] = await Promise.all([
				team.length ? db.$count(homes, and(inArray(homes.agentId, team), eq(homes.status, "live"))) : 0,
				db.$count(agencyMembers, and(eq(agencyMembers.agencyId, agency.id), eq(agencyMembers.status, "active"), isNotNull(agencyMembers.userId))),
			]);
			use = { homes: h, agents: a };
		}
		const list = await db
			.select()
			.from(payments)
			.where(eq(payments.userId, me.id))
			.orderBy(desc(payments.createdAt))
			.limit(100);
		return {
			billing: s.billing,
			kind,
			plan: kind ? PLANS[kind] : null,
			use,
			payBy: (u?.payBy as (typeof PAY_METHODS)[number] | null) ?? null,
			promote: PROMOTE,
			payments: list.map((p) => ({ ...p, ref: payRef(p.number) })),
		};
	}),

	setPayBy: protectedProcedure.input(z.object({ method })).handler(async ({ context: { db, me }, input }) => {
		await db.update(user).set({ payBy: input.method }).where(eq(user.id, me.id));
		return { ok: true };
	}),

	/** ask to promote a live home: a waiting payment, which staff mark paid once the money arrives */
	promote: protectedProcedure.input(z.object({ homeId: id })).handler(({ context: { db, me }, input }) => {
		limit(`promote:${me.id}`, 10, 60 * 60);
		return db.transaction(async (tx) => {
			const [h] = await tx.select().from(homes).where(eq(homes.id, input.homeId)).for("update");
			if (!h || (h.ownerId !== me.id && h.agentId !== me.id)) throw notFound("This home");
			if (h.status !== "live") throw cannot("Only a home on the website can be promoted.");
			const waiting = await tx.query.payments.findFirst({
				where: and(eq(payments.homeId, h.id), eq(payments.what, "promote"), eq(payments.status, "waiting")),
				columns: { id: true },
			});
			if (waiting) throw cannot("This home is already waiting for its promotion payment.");
			const u = await tx.query.user.findFirst({ where: eq(user.id, me.id), columns: { payBy: true } });
			const [p] = await tx
				.insert(payments)
				.values({
					userId: me.id,
					what: "promote",
					homeId: h.id,
					label: `Promote ${h.title}, ${PROMOTE.days} days`,
					amount: PROMOTE.price,
					method: (u?.payBy as (typeof PAY_METHODS)[number] | null) ?? "mtn",
				})
				.returning();
			if (!p) throw cannot("Try again.");
			await log(tx, { actorId: me.id, action: "payment.asked", subjectId: p.id, text: `${p.label} (${payRef(p.number)})` });
			return { ref: payRef(p.number), amount: p.amount, method: p.method };
		});
	}),

	/** take back a promotion that is not paid yet */
	cancel: protectedProcedure.input(z.object({ id })).handler(async ({ context: { db, me }, input }) => {
		const [p] = await db
			.delete(payments)
			.where(and(eq(payments.id, input.id), eq(payments.userId, me.id), eq(payments.status, "waiting")))
			.returning({ label: payments.label });
		if (!p) throw cannot("Only a payment still waiting can be taken back.");
		await log(db, { actorId: me.id, action: "payment.cancelled", subjectId: input.id, text: `${p.label} taken back` });
		return { ok: true };
	}),
};

const staff = staffProcedure("payments");

export const staffPaymentsRouter = {
	list: staff
		.input(z.object({ text: z.string().trim().max(80).default("") }))
		.handler(async ({ context: { db }, input }) => {
			const t = input.text ? likeText(input.text) : null;
			const rows = await db
				.select({ p: payments, name: user.name, email: user.email })
				.from(payments)
				.innerJoin(user, eq(user.id, payments.userId))
				.where(t ? or(ilike(user.name, t), ilike(user.email, t), ilike(payments.label, t), ilike(payments.payerRef, t)) : undefined)
				.orderBy(desc(payments.createdAt))
				.limit(300);
			return rows.map((r) => ({ ...r.p, ref: payRef(r.p.number), name: r.name, email: r.email }));
		}),

	/** a payment that came in without a request first (most often a plan) */
	record: staff
		.input(
			z.object({
				email: z.email().trim().toLowerCase(),
				label: z.string().trim().min(3).max(140),
				amount: z.number().int().min(100).max(100_000_000),
				method,
				payerRef: z.string().trim().min(3).max(80),
			}),
		)
		.handler(({ context: { db, me }, input }) =>
			saving(() =>
				db.transaction(async (tx) => {
					const u = await tx.query.user.findFirst({ where: sql`lower(${user.email}) = ${input.email}`, columns: { id: true } });
					if (!u) throw cannot("No one has an account with this email.");
					const [p] = await tx
						.insert(payments)
						.values({
							userId: u.id,
							what: "plan",
							label: input.label,
							amount: input.amount,
							method: input.method,
							payerRef: input.payerRef,
							status: "paid",
							paidAt: new Date(),
							recordedBy: me.id,
						})
						.returning();
					if (!p) throw cannot("Try again.");
					await log(tx, { actorId: me.id, action: "payment.recorded", subjectId: p.id, text: `${payRef(p.number)}: ${p.label}, Rwf ${p.amount} (${p.payerRef})` });
					return { ref: payRef(p.number) };
				}),
			),
		),

	/** the money arrived: the payer's reference is required, and a promotion starts */
	markPaid: staff.input(z.object({ id, payerRef: z.string().trim().min(3).max(80), method: method.optional() })).handler(({ context: { db, me }, input }) =>
		saving(() =>
			db.transaction(async (tx) => {
				const [p] = await tx.select().from(payments).where(eq(payments.id, input.id)).for("update");
				if (!p) throw notFound("This payment");
				if (p.status === "paid") throw cannot("This payment is already marked paid.");
				await tx
					.update(payments)
					.set({ status: "paid", payerRef: input.payerRef, method: input.method ?? p.method, paidAt: new Date(), recordedBy: me.id })
					.where(eq(payments.id, p.id));
				if (p.what === "promote" && p.homeId) await promote(tx, p.homeId);
				await log(tx, { actorId: me.id, action: "payment.paid", subjectId: p.id, text: `${payRef(p.number)} paid (${input.payerRef})` });
				return { ok: true };
			}),
		),
	),

	markFailed: staff.input(z.object({ id, note: z.string().trim().min(3).max(500) })).handler(({ context: { db, me }, input }) =>
		db.transaction(async (tx) => {
			const [p] = await tx.select().from(payments).where(eq(payments.id, input.id)).for("update");
			if (!p) throw notFound("This payment");
			if (p.status !== "waiting") throw cannot("Only a waiting payment can fail.");
			await tx.update(payments).set({ status: "failed", note: input.note, recordedBy: me.id }).where(eq(payments.id, p.id));
			await log(tx, { actorId: me.id, action: "payment.failed", subjectId: p.id, text: `${payRef(p.number)} failed: ${input.note}` });
			return { ok: true };
		}),
	),

	/** an email to the payer about a payment that is waiting or failed; once a day at most */
	remind: staff.input(z.object({ id })).handler(({ context: { db, me }, input }) =>
		db.transaction(async (tx) => {
			const [p] = await tx.select().from(payments).where(eq(payments.id, input.id));
			if (!p) throw notFound("This payment");
			if (p.status === "paid") throw cannot("This payment is paid.");
			const day = new Date().toISOString().slice(0, 10);
			await queueMail(tx, {
				key: `payment:${p.id}:remind:${day}`,
				toUserId: p.userId,
				kind: "payment_reminder",
				data: { ref: payRef(p.number), label: p.label, amount: p.amount, method: p.method },
				delay: 0,
			});
			await log(tx, { actorId: me.id, action: "payment.reminded", subjectId: p.id, text: `Reminder sent for ${payRef(p.number)}` });
			return { ok: true };
		}),
	),
};
