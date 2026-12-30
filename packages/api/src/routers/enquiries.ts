/* Enquiries: one for each buyer and home, made by the first message or visit request. The owner moves
   it through the stages and keeps a note the buyer never sees. */
import type { Tx } from "@my-better-t-app/db";
import { agents, conversations, enquiries, homes, messages, user } from "@my-better-t-app/db/schema";
import { and, asc, desc, eq, inArray, isNull, ne, or, type SQL } from "drizzle-orm";
import { z } from "zod";
import { protectedProcedure } from "../index";
import type { Me } from "../context";
import { cannot, notFound } from "../lib/errors";
import { teamOf } from "./agency";
import { queueMail } from "../lib/mail";

type HomeLite = { id: string; title: string; ownerId: string };

/** make the enquiry if it is the first time; the owner gets one email for it */
export async function ensureEnquiry(
	tx: Tx,
	home: HomeLite,
	buyer: { id: string; name: string },
	stage: "new" | "visit" = "new",
) {
	const [made] = await tx
		.insert(enquiries)
		.values({ homeId: home.id, buyerId: buyer.id, stage })
		.onConflictDoNothing({ target: [enquiries.homeId, enquiries.buyerId] })
		.returning({ id: enquiries.id });
	if (made)
		await queueMail(tx, {
			key: `enquiry:${made.id}`,
			toUserId: home.ownerId,
			kind: "enquiry_new",
			data: { homeId: home.id, homeTitle: home.title, buyerName: buyer.name },
			delay: 60,
		});
	else if (stage === "visit")
		// a visit request moves an early enquiry forward, never back
		await tx
			.update(enquiries)
			.set({ stage: "visit" })
			.where(
				and(
					eq(enquiries.homeId, home.id),
					eq(enquiries.buyerId, buyer.id),
					eq(enquiries.stage, "new"),
				),
			);
	return !!made;
}

const stage = z.enum(["new", "contacted", "visit", "offer", "closed"]);
const as = z.enum(["owner", "agent", "agency"]).default("owner");

/** the enquiries this person sees in this role */
async function scope(tx: Tx, me: Me, role: "owner" | "agent" | "agency"): Promise<SQL | undefined> {
	if (role === "agent")
		// the homes I listed as an agent (unless the agency gave the enquiry to someone else), and the
		// ones the agency gave me
		return or(
			and(eq(homes.agentId, me.id), or(isNull(enquiries.agentId), eq(enquiries.agentId, me.id))),
			eq(enquiries.agentId, me.id),
		);
	if (role === "agency") {
		const team = await teamOf(tx, me.id);
		return team.length ? inArray(homes.agentId, team) : eq(homes.id, "");
	}
	return and(eq(homes.ownerId, me.id), or(isNull(homes.agentId), ne(homes.agentId, me.id)));
}

export const enquiriesRouter = {
	/** people who asked about my homes */
	list: protectedProcedure
		.input(z.object({ stage: stage.optional(), as }).default({ as: "owner" }))
		.handler(async ({ context: { db, me }, input }) => {
			const w = await scope(db, me, input.as);
			const rows = await db
				.select({
					id: enquiries.id,
					stage: enquiries.stage,
					note: enquiries.note,
					createdAt: enquiries.createdAt,
					updatedAt: enquiries.updatedAt,
					homeId: homes.id,
					homeTitle: homes.title,
					buyerId: user.id,
					buyerName: user.name,
					// the buyer wrote to this owner, so the owner may call back
					buyerPhone: user.phone,
					/** in an agency: the agent it was given to */
					agentId: enquiries.agentId,
					agentName: agents.name,
				})
				.from(enquiries)
				.innerJoin(homes, eq(homes.id, enquiries.homeId))
				.innerJoin(user, eq(user.id, enquiries.buyerId))
				.leftJoin(agents, eq(agents.userId, enquiries.agentId))
				.where(and(w, input.stage ? eq(enquiries.stage, input.stage) : undefined))
				.orderBy(desc(enquiries.updatedAt))
				.limit(500);
			if (!rows.length) return [];
			// the conversation for each enquiry, and the buyer's first message in it
			const talks = await db
				.select({ id: conversations.id, homeId: conversations.homeId, aId: conversations.aId })
				.from(conversations)
				.where(
					and(
						inArray(conversations.homeId, [...new Set(rows.map((r) => r.homeId))]),
						eq(conversations.bId, me.id),
					),
				);
			const first = talks.length
				? await db
						.selectDistinctOn([messages.conversationId], {
							conversationId: messages.conversationId,
							body: messages.body,
						})
						.from(messages)
						.where(inArray(messages.conversationId, talks.map((t) => t.id)))
						.orderBy(messages.conversationId, asc(messages.createdAt))
				: [];
			return rows.map((r) => {
				const t = talks.find((x) => x.homeId === r.homeId && x.aId === r.buyerId);
				return {
					...r,
					conversationId: t?.id ?? null,
					message: first.find((f) => f.conversationId === t?.id)?.body ?? "",
				};
			});
		}),

	update: protectedProcedure
		.input(
			z.object({
				id: z.string().max(64),
				stage: stage.optional(),
				note: z.string().max(2000).optional(),
			}),
		)
		.handler(async ({ context: { db, me }, input }) => {
			// the owner, the agent it was given to, or the manager of the agency whose agent listed it
			const team = await teamOf(db, me.id);
			const [row] = await db
				.select({ id: enquiries.id, prev: enquiries.stage })
				.from(enquiries)
				.innerJoin(homes, eq(homes.id, enquiries.homeId))
				.where(
					and(
						eq(enquiries.id, input.id),
						or(
							eq(homes.ownerId, me.id),
							eq(enquiries.agentId, me.id),
							team.length ? inArray(homes.agentId, team) : undefined,
						),
					),
				);
			if (!row) throw notFound("This enquiry");
			const set: Partial<typeof enquiries.$inferInsert> = {};
			if (input.stage) set.stage = input.stage;
			if (input.note !== undefined) set.note = input.note;
			if (Object.keys(set).length)
				await db.update(enquiries).set(set).where(eq(enquiries.id, row.id));
			// Undo of a stage move is done by the browser sending the old stage back
			return { id: row.id, stage: input.stage ?? row.prev, prevStage: row.prev };
		}),

	/** the agency manager gives an enquiry to one of the agency's active agents, or takes it back (null) */
	assign: protectedProcedure
		.input(z.object({ id: z.string().max(64), agentId: z.string().max(64).nullable() }))
		.handler(async ({ context: { db, me }, input }) => {
			const team = await teamOf(db, me.id);
			if (!team.length) throw cannot("Only the agency manager can do this.");
			if (input.agentId && !team.includes(input.agentId))
				throw cannot("This person is not an active agent in your agency.");
			const [row] = await db
				.select({ id: enquiries.id })
				.from(enquiries)
				.innerJoin(homes, eq(homes.id, enquiries.homeId))
				.where(and(eq(enquiries.id, input.id), inArray(homes.agentId, team)));
			if (!row) throw notFound("This enquiry");
			await db.update(enquiries).set({ agentId: input.agentId }).where(eq(enquiries.id, row.id));
			return { ok: true };
		}),
};
