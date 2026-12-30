/* Reports: anyone can report a live home (signed out too, 5 an hour from one address); a signed-in
   person can report the other person in a conversation. Staff close them in Admin reports. Closing
   with an action (hide the home, suspend the person) closes every open report on the same subject,
   in one transaction with the action itself. */
import { conversations, homes, reports, user } from "@my-better-t-app/db/schema";
import { and, desc, eq, or, sql } from "drizzle-orm";
import { z } from "zod";
import { protectedProcedure, publicProcedure, staffProcedure } from "../index";
import { cannot, notFound } from "../lib/errors";
import { limit } from "../lib/limit";
import { log } from "../lib/log";
import { hideHome, suspendUser } from "../lib/moderate";

const id = z.string().max(64);
const details = z.string().trim().max(1000).default("");
/** a fake home or money asked before a visit can cost someone money: staff see these first */
const URGENT = new Set(["different_home", "money_first"]);
export const refOf = (n: number) => `RP-${String(n).padStart(4, "0")}`;

const homeReason = z.enum(["different_home", "money_first", "gone", "wrong_details", "other"]);
const personReason = z.enum(["money_first", "rude", "spam", "other"]);

export const reportsRouter = {
	home: publicProcedure
		.input(z.object({ homeId: id, reason: homeReason, details }))
		.handler(async ({ context: { db, me, ip }, input }) => {
			limit(`report:${me?.id ?? ip}`, 5, 60 * 60);
			const h = await db.query.homes.findFirst({
				where: and(eq(homes.id, input.homeId), eq(homes.status, "live")),
				columns: { id: true, title: true, ownerId: true },
			});
			if (!h) throw notFound("This home");
			if (me?.id === h.ownerId) throw cannot("You cannot report your own home.");
			if (me) {
				// the same person reporting the same home again adds nothing while the first is open
				const open = await db.query.reports.findFirst({
					where: and(eq(reports.homeId, h.id), eq(reports.byUserId, me.id), eq(reports.state, "open")),
					columns: { id: true },
				});
				if (open) return { ok: true };
			}
			await db.insert(reports).values({
				homeId: h.id,
				subject: h.title,
				reason: input.reason,
				details: input.details,
				byUserId: me?.id ?? null,
				level: URGENT.has(input.reason) ? "urgent" : "normal",
			});
			return { ok: true };
		}),

	/** the other person in one of my conversations */
	person: protectedProcedure
		.input(z.object({ conversationId: id, reason: personReason, details }))
		.handler(async ({ context: { db, me }, input }) => {
			limit(`report:${me.id}`, 5, 60 * 60);
			const c = await db.query.conversations.findFirst({
				where: and(eq(conversations.id, input.conversationId), or(eq(conversations.aId, me.id), eq(conversations.bId, me.id))),
			});
			if (!c) throw notFound("This conversation");
			const otherId = c.aId === me.id ? c.bId : c.aId;
			const other = await db.query.user.findFirst({ where: eq(user.id, otherId), columns: { name: true, email: true } });
			if (!other) throw notFound("This person");
			const open = await db.query.reports.findFirst({
				where: and(eq(reports.userId, otherId), eq(reports.byUserId, me.id), eq(reports.state, "open")),
				columns: { id: true },
			});
			if (open) return { ok: true };
			await db.insert(reports).values({
				userId: otherId,
				subject: other.name || "A person without a name",
				reason: input.reason,
				details: input.details,
				byUserId: me.id,
				level: URGENT.has(input.reason) ? "urgent" : "normal",
			});
			return { ok: true };
		}),
};

const staff = staffProcedure("reports");
const by = user;

export const staffReportsRouter = {
	/** open reports, urgent first, or the newest closed ones */
	list: staff.input(z.object({ closed: z.boolean().default(false) })).handler(async ({ context: { db }, input }) => {
		const rows = await db
			.select({
				id: reports.id,
				number: reports.number,
				homeId: reports.homeId,
				userId: reports.userId,
				subject: reports.subject,
				reason: reports.reason,
				details: reports.details,
				level: reports.level,
				state: reports.state,
				action: reports.action,
				note: reports.note,
				createdAt: reports.createdAt,
				closedAt: reports.closedAt,
				byName: by.name,
				byEmail: by.email,
			})
			.from(reports)
			.leftJoin(by, eq(by.id, reports.byUserId))
			.where(eq(reports.state, input.closed ? "closed" : "open"))
			.orderBy(...(input.closed ? [desc(reports.closedAt)] : [sql`${reports.level} = 'normal'`, reports.createdAt]))
			.limit(300);
		// how many open reports each subject has, so staff see "3 people" on each
		const counts = new Map<string, number>();
		if (!input.closed)
			for (const r of rows) {
				const k = r.homeId ?? r.userId ?? r.id;
				counts.set(k, (counts.get(k) ?? 0) + 1);
			}
		return rows.map((r) => ({ ...r, ref: refOf(r.number), others: (counts.get(r.homeId ?? r.userId ?? r.id) ?? 1) - 1 }));
	}),

	/** close with no action, or hide the home / suspend the person; staff write why, the owner reads it */
	close: staff
		.input(
			z.object({
				id,
				action: z.enum(["none", "hide_home", "suspend_user"]),
				note: z.string().trim().min(5).max(1000),
			}),
		)
		.handler(({ context: { db, me }, input }) =>
			db.transaction(async (tx) => {
				const [r] = await tx.select().from(reports).where(eq(reports.id, input.id)).for("update");
				if (!r) throw notFound("This report");
				if (r.state === "closed") throw cannot("This report was already closed.");
				if (input.action === "hide_home") {
					if (!r.homeId) throw cannot("This report is not about a home.");
					await hideHome(tx, me, r.homeId, input.note);
				}
				if (input.action === "suspend_user") {
					// a report about a home suspends its owner
					const target = r.userId ?? (r.homeId ? (await tx.query.homes.findFirst({ where: eq(homes.id, r.homeId), columns: { ownerId: true } }))?.ownerId : null);
					if (!target) throw cannot("There is no one to suspend for this report.");
					await suspendUser(tx, me, target, input.note);
				}
				// an action closes the other open reports on the same subject; "no action" closes only this one
				const same =
					input.action === "none"
						? eq(reports.id, r.id)
						: r.homeId
							? eq(reports.homeId, r.homeId)
							: r.userId
								? eq(reports.userId, r.userId)
								: eq(reports.id, r.id);
				const closed = await tx
					.update(reports)
					.set({ state: "closed", action: input.action, note: input.note, closedBy: me.id, closedAt: new Date() })
					.where(and(same, eq(reports.state, "open")))
					.returning({ number: reports.number });
				await log(tx, {
					actorId: me.id,
					action: "report.closed",
					subjectId: r.id,
					text: `${closed.map((c) => refOf(c.number)).join(", ")} closed (${input.action.replace("_", " ")}): ${input.note}`,
				});
				return { closed: closed.length };
			}),
		),
};
