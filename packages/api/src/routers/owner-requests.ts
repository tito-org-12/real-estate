/* Owner requests ("Ask an agent"). The owner sends one request to up to maxAgents approved agents
   (Admin settings); they have replyHours to answer.
   Each agent accepts (which opens a conversation with the owner) or declines. The owner chooses one
   accepted agent; the others become "not chosen". An agent who has not answered by replyBy becomes
   "no reply" (markNoReply, run every 10 minutes), and the request shows in Admin.
   Every change locks the request row first, so an owner choosing and an agent declining at the same
   moment cannot both win. */
import type { Tx } from "@my-better-t-app/db";
import {
	agencies,
	agencyMembers,
	agents,
	conversations,
	ownerRequestAgents,
	ownerRequests,
	user,
} from "@my-better-t-app/db/schema";
import { and, asc, desc, eq, inArray, lt, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { protectedProcedure, staffProcedure } from "../index";
import { cannot, notFound } from "../lib/errors";
import { limit } from "../lib/limit";
import { log } from "../lib/log";
import { queueMail } from "../lib/mail";
import { getSettings } from "../lib/settings";
import { post } from "./talk";

/** the most agents any request may ask; Admin settings choose the real number, up to this */
const MOST_AGENTS = 10;
const replyBy = (hours: number) => new Date(Date.now() + hours * 3600e3);

const short = (n: number) => z.string().trim().max(n);
const id = z.string().max(64);
export const refOf = (n: number) => `IM-OR-${String(n).padStart(4, "0")}`;

type Request = typeof ownerRequests.$inferSelect;

async function lockRequest(tx: Tx, requestId: string): Promise<Request> {
	const [r] = await tx.select().from(ownerRequests).where(eq(ownerRequests.id, requestId)).for("update");
	if (!r) throw notFound("This request");
	return r;
}

/** the agents on a request, with what the owner may see of them */
async function agentsOf(tx: Tx, requestIds: string[]) {
	if (!requestIds.length) return [];
	return tx
		.select({
			requestId: ownerRequestAgents.requestId,
			agentId: ownerRequestAgents.agentId,
			status: ownerRequestAgents.status,
			conversationId: ownerRequestAgents.conversationId,
			answeredAt: ownerRequestAgents.answeredAt,
			name: agents.name,
			slug: agents.slug,
			agency: sql<string>`coalesce(${agencies.name}, ${agents.agencyName})`,
		})
		.from(ownerRequestAgents)
		.innerJoin(agents, eq(agents.userId, ownerRequestAgents.agentId))
		.leftJoin(
			agencyMembers,
			and(eq(agencyMembers.userId, agents.userId), eq(agencyMembers.status, "active")),
		)
		.leftJoin(agencies, eq(agencies.id, agencyMembers.agencyId))
		.where(inArray(ownerRequestAgents.requestId, requestIds))
		.orderBy(asc(ownerRequestAgents.createdAt));
}

/** add agents to a request: only approved ones, not the owner, not twice; each gets an email */
async function askAgents(tx: Tx, r: Request, agentIds: string[], addedBy: string | null) {
	const ok = await tx
		.select({ userId: agents.userId })
		.from(agents)
		.where(and(inArray(agents.userId, agentIds), eq(agents.status, "approved"), ne(agents.userId, r.ownerId)));
	if (ok.length !== new Set(agentIds).size) throw cannot("One of these agents cannot take requests now.");
	const made = await tx
		.insert(ownerRequestAgents)
		.values(ok.map((a) => ({ requestId: r.id, agentId: a.userId, addedBy })))
		.onConflictDoNothing()
		.returning({ agentId: ownerRequestAgents.agentId });
	for (const a of made)
		await queueMail(tx, {
			key: `request:${r.id}:${a.agentId}`,
			toUserId: a.agentId,
			kind: "owner_request",
			data: {
				ref: refOf(r.number),
				place: `${r.sector}, ${r.district}`,
				deal: r.deal,
				hours: Math.max(1, Math.round((r.replyBy.getTime() - Date.now()) / 3600e3)),
			},
			delay: 60,
		});
	return made.length;
}

const request = z
	.object({
		deal: z.enum(["sale", "rent"]),
		type: z.enum(["house", "apartment", "land", "commercial"]),
		district: short(60).min(2),
		sector: short(60).min(2),
		beds: z.number().int().min(0).max(50).default(0),
		size: z.number().int().min(0).max(10_000_000).default(0),
		price: z.number().int().min(0).max(1_000_000_000_000).nullable().default(null),
		upi: short(40)
			.regex(/^[0-9/ -]*$/, "A UPI has only numbers and slashes.")
			.nullable()
			.default(null),
		note: short(2000).default(""),
		contactName: short(80).min(2),
		contactPhone: short(30).default(""),
		contactEmail: z.string().trim().max(200).email().or(z.literal("")).default(""),
		contactBy: z.enum(["whatsapp", "call", "email"]).default("whatsapp"),
		livesAbroad: z.boolean().default(false),
		agentIds: z.array(id).min(1).max(MOST_AGENTS),
	})
	.refine((r) => (r.contactBy === "email" ? !!r.contactEmail : r.contactPhone.replace(/\D/g, "").length >= 9), {
		message: "Give the phone number or email agents should use.",
		path: ["contactPhone"],
	});

/** what an agent sees of a request: the contact details only once they accepted */
const forAgent = (r: Request, status: string) => {
	const open = status === "accepted" || status === "chosen";
	return {
		id: r.id,
		ref: refOf(r.number),
		deal: r.deal,
		type: r.type,
		district: r.district,
		sector: r.sector,
		beds: r.beds,
		size: r.size,
		price: r.price,
		note: r.note,
		livesAbroad: r.livesAbroad,
		contactBy: r.contactBy,
		contactName: r.contactName,
		contactPhone: open ? r.contactPhone : "",
		contactEmail: open ? r.contactEmail : "",
		upi: open ? r.upi : null,
		status: r.status,
		replyBy: r.replyBy,
		createdAt: r.createdAt,
	};
};

export const ownerRequestsRouter = {
	/** the agents an owner may ask: approved, best fit first (the page orders them) */
	send: protectedProcedure.input(request).handler(({ context: { db, me }, input }) => {
		limit(`request:${me.id}`, 5, 24 * 60 * 60);
		const { agentIds, ...fields } = input;
		return db.transaction(async (tx) => {
			const s = await getSettings(tx);
			if (agentIds.length > s.maxAgents) throw cannot(`Choose at most ${s.maxAgents} agents.`);
			// one open request at a time: the owner chooses or cancels before asking again
			const [open] = await tx
				.select({ id: ownerRequests.id })
				.from(ownerRequests)
				.where(and(eq(ownerRequests.ownerId, me.id), eq(ownerRequests.status, "open")))
				.for("update");
			if (open) throw cannot("You already have a request waiting. Choose an agent or cancel it first.");
			const [r] = await tx
				.insert(ownerRequests)
				.values({ ...fields, ownerId: me.id, replyBy: replyBy(s.replyHours) })
				.returning();
			if (!r) throw cannot("The request could not be sent. Try again.");
			await askAgents(tx, r, agentIds, null);
			await log(tx, {
				actorId: me.id,
				action: "request.sent",
				subjectId: r.id,
				text: `${me.name || me.email} asked ${agentIds.length} agents (${refOf(r.number)})`,
			});
			return { id: r.id, ref: refOf(r.number) };
		});
	}),

	/** my latest request that is not cancelled, with each agent's answer; null if none */
	mine: protectedProcedure.handler(async ({ context: { db, me } }) => {
		const [r] = await db
			.select()
			.from(ownerRequests)
			.where(and(eq(ownerRequests.ownerId, me.id), ne(ownerRequests.status, "cancelled")))
			.orderBy(desc(ownerRequests.createdAt))
			.limit(1);
		if (!r) return null;
		return { ...r, ref: refOf(r.number), agents: await agentsOf(db, [r.id]) };
	}),

	/** the owner chooses one agent who accepted */
	choose: protectedProcedure
		.input(z.object({ id, agentId: id }))
		.handler(({ context: { db, me }, input }) =>
			db.transaction(async (tx) => {
				const r = await lockRequest(tx, input.id);
				if (r.ownerId !== me.id) throw notFound("This request");
				if (r.status !== "open") throw cannot("This request is closed.");
				const [a] = await tx
					.select()
					.from(ownerRequestAgents)
					.where(and(eq(ownerRequestAgents.requestId, r.id), eq(ownerRequestAgents.agentId, input.agentId)));
				if (a?.status !== "accepted") throw cannot("You can choose an agent who accepted.");
				await tx
					.update(ownerRequestAgents)
					.set({ status: "chosen" })
					.where(and(eq(ownerRequestAgents.requestId, r.id), eq(ownerRequestAgents.agentId, a.agentId)));
				await tx
					.update(ownerRequestAgents)
					.set({ status: "not_chosen" })
					.where(
						and(
							eq(ownerRequestAgents.requestId, r.id),
							inArray(ownerRequestAgents.status, ["waiting", "accepted"]),
						),
					);
				await tx.update(ownerRequests).set({ status: "chosen" }).where(eq(ownerRequests.id, r.id));
				await queueMail(tx, {
					key: `request-chosen:${r.id}`,
					toUserId: a.agentId,
					kind: "owner_request_chosen",
					data: { ref: refOf(r.number), place: `${r.sector}, ${r.district}` },
				});
				await log(tx, {
					actorId: me.id,
					action: "request.chosen",
					subjectId: r.id,
					text: `${me.name || me.email} chose an agent (${refOf(r.number)})`,
				});
				return { ok: true };
			}),
		),

	/** the owner cancels; agents who were waiting or had accepted become "not chosen" */
	cancel: protectedProcedure.input(z.object({ id })).handler(({ context: { db, me }, input }) =>
		db.transaction(async (tx) => {
			const r = await lockRequest(tx, input.id);
			if (r.ownerId !== me.id) throw notFound("This request");
			if (r.status !== "open") throw cannot("This request is closed.");
			await tx.update(ownerRequests).set({ status: "cancelled" }).where(eq(ownerRequests.id, r.id));
			await tx
				.update(ownerRequestAgents)
				.set({ status: "not_chosen" })
				.where(
					and(eq(ownerRequestAgents.requestId, r.id), inArray(ownerRequestAgents.status, ["waiting", "accepted"])),
				);
			await log(tx, {
				actorId: me.id,
				action: "request.cancelled",
				subjectId: r.id,
				text: `${refOf(r.number)} was cancelled by the owner`,
			});
			return { ok: true };
		}),
	),

	/** an agent's requests, newest first. TODO: page past 200 */
	inbox: protectedProcedure.handler(async ({ context: { db, me } }) => {
		const rows = await db
			.select({ r: ownerRequests, status: ownerRequestAgents.status, conversationId: ownerRequestAgents.conversationId })
			.from(ownerRequestAgents)
			.innerJoin(ownerRequests, eq(ownerRequests.id, ownerRequestAgents.requestId))
			.where(eq(ownerRequestAgents.agentId, me.id))
			.orderBy(desc(ownerRequestAgents.createdAt))
			.limit(200);
		return rows.map(({ r, status, conversationId }) => ({
			...forAgent(r, status),
			mine: status,
			conversationId,
		}));
	}),

	/** an agent accepts (a conversation with the owner opens) or declines */
	answer: protectedProcedure
		.input(z.object({ id, accept: z.boolean() }))
		.handler(({ context: { db, me }, input }) =>
			db.transaction(async (tx) => {
				const r = await lockRequest(tx, input.id);
				const [a] = await tx
					.select()
					.from(ownerRequestAgents)
					.where(and(eq(ownerRequestAgents.requestId, r.id), eq(ownerRequestAgents.agentId, me.id)));
				if (!a) throw notFound("This request");
				if (r.status !== "open") throw cannot("The owner has closed this request.");
				if (a.status !== "waiting" && a.status !== "no_reply")
					throw cannot("You already answered this request.");
				let conversationId: string | null = null;
				if (input.accept) {
					// the conversation about no home the two may already have, whoever started it
					const pair = and(
						sql`${conversations.homeId} is null`,
						sql`((${conversations.aId} = ${me.id} and ${conversations.bId} = ${r.ownerId}) or (${conversations.aId} = ${r.ownerId} and ${conversations.bId} = ${me.id}))`,
					);
					let c = await tx.query.conversations.findFirst({ where: pair });
					if (!c) {
						await tx
							.insert(conversations)
							.values({ homeId: null, aId: me.id, bId: r.ownerId })
							.onConflictDoNothing();
						c = await tx.query.conversations.findFirst({ where: pair });
					}
					if (!c) throw cannot("Try again.");
					conversationId = c.id;
					await post(
						tx,
						me,
						c,
						{
							id: crypto.randomUUID(),
							body: `I can help with your ${r.type} in ${r.sector}, ${r.district} (${refOf(r.number)}). When can we talk?`,
						},
						"",
					);
				}
				await tx
					.update(ownerRequestAgents)
					.set({ status: input.accept ? "accepted" : "declined", answeredAt: new Date(), conversationId })
					.where(and(eq(ownerRequestAgents.requestId, r.id), eq(ownerRequestAgents.agentId, me.id)));
				if (input.accept)
					await queueMail(tx, {
						key: `request-accepted:${r.id}:${me.id}`,
						toUserId: r.ownerId,
						kind: "owner_request_accepted",
						data: { ref: refOf(r.number), agentName: me.name },
					});
				await log(tx, {
					actorId: me.id,
					action: input.accept ? "request.accepted" : "request.declined",
					subjectId: r.id,
					text: `${me.name} ${input.accept ? "accepted" : "declined"} ${refOf(r.number)}`,
				});
				return { conversationId };
			}),
		),
};

/* Admin owner requests */
const ownersPage = staffProcedure("owners");

export const staffRequestsRouter = {
	/** open requests, oldest first, with each agent's answer and the owner's details */
	list: ownersPage.handler(async ({ context: { db } }) => {
		const rows = await db
			.select({ r: ownerRequests, ownerName: user.name, ownerEmail: user.email })
			.from(ownerRequests)
			.innerJoin(user, eq(user.id, ownerRequests.ownerId))
			.orderBy(sql`${ownerRequests.status} = 'open' desc`, asc(ownerRequests.createdAt))
			.limit(300);
		const asked = await agentsOf(
			db,
			rows.map((x) => x.r.id),
		);
		return rows.map(({ r, ownerName, ownerEmail }) => ({
			...r,
			ref: refOf(r.number),
			ownerName,
			ownerEmail,
			agents: asked.filter((a) => a.requestId === r.id),
		}));
	}),

	/** staff ask more agents, for example when the first ones did not answer; the deadline moves */
	addAgents: ownersPage
		.input(z.object({ id, agentIds: z.array(id).min(1).max(MOST_AGENTS) }))
		.handler(({ context: { db, me }, input }) =>
			db.transaction(async (tx) => {
				const s = await getSettings(tx);
				if (input.agentIds.length > s.maxAgents) throw cannot(`Choose at most ${s.maxAgents} agents.`);
				const r = await lockRequest(tx, input.id);
				if (r.status !== "open") throw cannot("This request is closed.");
				// the new deadline first, so the emails to the new agents give the right time
				const [moved] = await tx
					.update(ownerRequests)
					.set({ replyBy: replyBy(s.replyHours) })
					.where(eq(ownerRequests.id, r.id))
					.returning();
				const n = await askAgents(tx, moved ?? r, input.agentIds, me.id);
				await log(tx, {
					actorId: me.id,
					action: "request.agents_added",
					subjectId: r.id,
					text: `${me.name} asked ${n} more agents (${refOf(r.number)})`,
				});
				return { added: n };
			}),
		),
};

/** every 10 minutes: agents still waiting after the deadline become "no reply". Only rows still
    "waiting" change, so a second run, or a second server, finds nothing to do */
export async function markNoReply(tx: Tx) {
	const late = await tx
		.update(ownerRequestAgents)
		.set({ status: "no_reply" })
		.where(
			and(
				eq(ownerRequestAgents.status, "waiting"),
				inArray(
					ownerRequestAgents.requestId,
					tx
						.select({ id: ownerRequests.id })
						.from(ownerRequests)
						.where(and(eq(ownerRequests.status, "open"), lt(ownerRequests.replyBy, new Date()))),
				),
			),
		)
		.returning({ requestId: ownerRequestAgents.requestId });
	return late.length;
}
