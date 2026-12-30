/* Messages. A buyer starts a conversation about a home; after that both people write in it.
   The browser asks for news every 10 seconds in an open conversation and every minute elsewhere.
   If a message is still unread after 5 minutes, the other person gets one email (at most one an hour
   for each conversation). */
import type { Tx } from "@my-better-t-app/db";
import { agents, conversations, homes, messages, user } from "@my-better-t-app/db/schema";
import { and, desc, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { protectedProcedure } from "../index";
import type { Me } from "../context";
import { cannot, notFound } from "../lib/errors";
import { limit } from "../lib/limit";
import { queueMail } from "../lib/mail";
import { ensureEnquiry } from "./enquiries";

const body = z.string().trim().min(1).max(4000);
const msgId = z.string().uuid();
const UNREAD_DELAY = 5 * 60;

type Conversation = typeof conversations.$inferSelect;

export async function mine(tx: Tx, me: Me, id: string): Promise<Conversation> {
	const c = await tx.query.conversations.findFirst({
		where: and(
			eq(conversations.id, id),
			or(eq(conversations.aId, me.id), eq(conversations.bId, me.id)),
		),
	});
	if (!c) throw notFound("This conversation");
	return c;
}

/** save the message (once, by its id), mark it read for the sender, and queue the email */
export async function post(
	tx: Tx,
	me: Me,
	c: Conversation,
	m: { id: string; body: string },
	homeTitle: string,
) {
	const [made] = await tx
		.insert(messages)
		.values({ id: m.id, conversationId: c.id, senderId: me.id, body: m.body })
		.onConflictDoNothing({ target: messages.id })
		.returning();
	if (!made) {
		const again = await tx.query.messages.findFirst({ where: eq(messages.id, m.id) });
		// the same id from someone else, or in another conversation, is refused
		if (!again || again.senderId !== me.id || again.conversationId !== c.id)
			throw cannot("This message could not be sent. Try again.");
		return again;
	}
	const now = made.createdAt;
	await tx
		.update(conversations)
		.set(c.aId === me.id ? { lastMessageAt: now, aReadAt: now } : { lastMessageAt: now, bReadAt: now })
		.where(eq(conversations.id, c.id));
	const to = c.aId === me.id ? c.bId : c.aId;
	const hour = Math.floor(now.getTime() / 3_600_000);
	await queueMail(tx, {
		key: `unread:${c.id}:${to}:${hour}`,
		toUserId: to,
		kind: "message_unread",
		data: { conversationId: c.id, messageId: made.id, fromName: me.name, homeTitle },
		delay: UNREAD_DELAY,
	});
	return made;
}

export const talkRouter = {
	/** my conversations, newest first, with the last message and whether I have read it */
	list: protectedProcedure.handler(async ({ context: { db, me } }) => {
		const a = alias(user, "a");
		const b = alias(user, "b");
		const rows = await db
			.select({
				id: conversations.id,
				homeId: conversations.homeId,
				homeTitle: homes.title,
				aId: conversations.aId,
				aName: a.name,
				bName: b.name,
				aReadAt: conversations.aReadAt,
				bReadAt: conversations.bReadAt,
				lastMessageAt: conversations.lastMessageAt,
			})
			.from(conversations)
			.innerJoin(a, eq(a.id, conversations.aId))
			.innerJoin(b, eq(b.id, conversations.bId))
			.leftJoin(homes, eq(homes.id, conversations.homeId))
			.where(or(eq(conversations.aId, me.id), eq(conversations.bId, me.id)))
			.orderBy(desc(conversations.lastMessageAt))
			.limit(100);
		const ids = rows.map((r) => r.id);
		const last = ids.length
			? await db
					.selectDistinctOn([messages.conversationId], {
						conversationId: messages.conversationId,
						body: messages.body,
						senderId: messages.senderId,
						createdAt: messages.createdAt,
					})
					.from(messages)
					.where(inArray(messages.conversationId, ids))
					.orderBy(messages.conversationId, desc(messages.createdAt))
			: [];
		return rows.map((r) => {
			const iAmA = r.aId === me.id;
			const l = last.find((x) => x.conversationId === r.id);
			const readAt = iAmA ? r.aReadAt : r.bReadAt;
			return {
				id: r.id,
				homeId: r.homeId,
				homeTitle: r.homeTitle,
				withName: iAmA ? r.bName : r.aName,
				lastMessageAt: r.lastMessageAt,
				preview: l?.body.slice(0, 140) ?? "",
				unread: !!l && l.senderId !== me.id && (!readAt || readAt < l.createdAt),
			};
		});
	}),

	/** messages in one conversation (after a time, for polling); reading them marks them read */
	thread: protectedProcedure
		.input(z.object({ id: z.string().max(64), after: z.coerce.date().optional() }))
		.handler(async ({ context: { db, me }, input }) => {
			const c = await mine(db, me, input.id);
			const rows = await db
				.select({
					id: messages.id,
					senderId: messages.senderId,
					body: messages.body,
					createdAt: messages.createdAt,
				})
				.from(messages)
				.where(
					and(
						eq(messages.conversationId, c.id),
						input.after ? gt(messages.createdAt, input.after) : undefined,
					),
				)
				.orderBy(desc(messages.createdAt))
				.limit(200);
			const now = new Date();
			await db
				.update(conversations)
				.set(c.aId === me.id ? { aReadAt: now } : { bReadAt: now })
				.where(eq(conversations.id, c.id));
			return rows.reverse().map((m) => ({ ...m, mine: m.senderId === me.id }));
		}),

	/** a buyer's first message about a home: makes the conversation and the enquiry */
	start: protectedProcedure
		.input(z.object({ homeId: z.string().max(64), id: msgId, body }))
		.handler(async ({ context: { db, me }, input }) => {
			limit(`msg:${me.id}`, 30, 60);
			limit(`start:${me.id}`, 20, 60 * 60);
			return db.transaction(async (tx) => {
				const home = await tx.query.homes.findFirst({
					where: eq(homes.id, input.homeId),
					columns: { id: true, title: true, ownerId: true, status: true },
				});
				if (!home || home.status !== "live") throw notFound();
				if (home.ownerId === me.id) throw cannot("This is your own home.");
				await tx
					.insert(conversations)
					.values({ homeId: home.id, aId: me.id, bId: home.ownerId })
					.onConflictDoNothing();
				const c = await tx.query.conversations.findFirst({
					where: and(
						eq(conversations.homeId, home.id),
						eq(conversations.aId, me.id),
						eq(conversations.bId, home.ownerId),
					),
				});
				if (!c) throw cannot("This message could not be sent. Try again.");
				await ensureEnquiry(tx, home, me);
				const m = await post(tx, me, c, input, home.title);
				return { conversationId: c.id, message: { ...m, mine: true } };
			});
		}),

	/** a first message to an approved agent, from their profile: a conversation about no home */
	startWithAgent: protectedProcedure
		.input(z.object({ agentId: z.string().max(64), id: msgId, body }))
		.handler(async ({ context: { db, me }, input }) => {
			limit(`msg:${me.id}`, 30, 60);
			limit(`start:${me.id}`, 20, 60 * 60);
			return db.transaction(async (tx) => {
				const a = await tx.query.agents.findFirst({
					where: and(eq(agents.userId, input.agentId), eq(agents.status, "approved")),
					columns: { userId: true },
				});
				if (!a) throw notFound("This agent");
				if (a.userId === me.id) throw cannot("This is your own profile.");
				// one conversation for the two of them about no home, whoever wrote first
				const found = await tx.query.conversations.findFirst({
					where: and(
						isNull(conversations.homeId),
						or(
							and(eq(conversations.aId, me.id), eq(conversations.bId, a.userId)),
							and(eq(conversations.aId, a.userId), eq(conversations.bId, me.id)),
						),
					),
				});
				if (!found)
					await tx
						.insert(conversations)
						.values({ homeId: null, aId: me.id, bId: a.userId })
						.onConflictDoNothing();
				const c =
					found ??
					(await tx.query.conversations.findFirst({
						where: and(
							isNull(conversations.homeId),
							eq(conversations.aId, me.id),
							eq(conversations.bId, a.userId),
						),
					}));
				if (!c) throw cannot("This message could not be sent. Try again.");
				const m = await post(tx, me, c, input, "");
				return { conversationId: c.id, message: { ...m, mine: true } };
			});
		}),

	send: protectedProcedure
		.input(z.object({ conversationId: z.string().max(64), id: msgId, body }))
		.handler(async ({ context: { db, me }, input }) => {
			limit(`msg:${me.id}`, 30, 60);
			return db.transaction(async (tx) => {
				const c = await mine(tx, me, input.conversationId);
				const home = c.homeId
					? await tx.query.homes.findFirst({
							where: eq(homes.id, c.homeId),
							columns: { title: true },
						})
					: undefined;
				const m = await post(tx, me, c, input, home?.title ?? "");
				return { message: { ...m, mine: true } };
			});
		}),

	read: protectedProcedure
		.input(z.object({ id: z.string().max(64) }))
		.handler(async ({ context: { db, me }, input }) => {
			const c = await mine(db, me, input.id);
			const now = new Date();
			await db
				.update(conversations)
				.set(c.aId === me.id ? { aReadAt: now } : { bReadAt: now })
				.where(eq(conversations.id, c.id));
			return { ok: true };
		}),

	/** how many conversations have something I have not read (the menu badge) */
	unread: protectedProcedure.handler(async ({ context: { db, me } }) => {
		const rows = await db
			.select({
				aId: conversations.aId,
				aReadAt: conversations.aReadAt,
				bReadAt: conversations.bReadAt,
				lastMessageAt: conversations.lastMessageAt,
			})
			.from(conversations)
			.where(or(eq(conversations.aId, me.id), eq(conversations.bId, me.id)))
			.limit(500);
		// lastMessageAt moves for my own messages too, but then my readAt moves with it
		return {
			count: rows.filter((r) => {
				const readAt = r.aId === me.id ? r.aReadAt : r.bReadAt;
				return !readAt || readAt < r.lastMessageAt;
			}).length,
		};
	}),
};
