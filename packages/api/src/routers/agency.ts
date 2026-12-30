/* Agencies. An approved agent sets one up and becomes its manager. The manager invites agents by email:
   the link (/join/<token>) works for 7 days and once. The manager can pause or remove a member and give
   enquiries to the agency's agents (enquiries.assign). */
import { createHash, randomBytes } from "node:crypto";
import type { Tx } from "@my-better-t-app/db";
import { agencies, agencyMembers, agents, user } from "@my-better-t-app/db/schema";
import { and, asc, eq, gt, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import type { Me } from "../context";
import { protectedProcedure, publicProcedure } from "../index";
import { cannot, isUnique, notFound } from "../lib/errors";
import { limit } from "../lib/limit";
import { log } from "../lib/log";
import { queueMail } from "../lib/mail";
import { approvedAgent } from "./agents";

const INVITE_DAYS = 7;
const MAX_MEMBERS = 50;
const short = (n: number) => z.string().trim().max(n);
const memberId = z.string().max(64);
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

/** the agency I manage, locked for this transaction; refused if I manage none */
async function myAgency(tx: Tx, me: Me) {
	const [a] = await tx.select().from(agencies).where(eq(agencies.managerId, me.id)).for("update");
	if (!a) throw cannot("Only the agency manager can do this.");
	return a;
}

/** a member of my agency, locked */
async function myMember(tx: Tx, agencyId: string, id: string) {
	const [m] = await tx
		.select()
		.from(agencyMembers)
		.where(and(eq(agencyMembers.id, id), eq(agencyMembers.agencyId, agencyId)))
		.for("update");
	if (!m) throw notFound("This team member");
	return m;
}

/** the user ids of the active agents in the agency I manage (for its homes and enquiries) */
export async function teamOf(tx: Tx, managerId: string) {
	const rows = await tx
		.select({ userId: agencyMembers.userId })
		.from(agencyMembers)
		.innerJoin(agencies, eq(agencies.id, agencyMembers.agencyId))
		.where(and(eq(agencies.managerId, managerId), eq(agencyMembers.status, "active")));
	return rows.map((r) => r.userId).filter((x): x is string => !!x);
}

async function sendInvite(
	tx: Tx,
	me: Me,
	agency: { id: string; name: string },
	m: { id: string; name: string; email: string },
) {
	const token = randomBytes(32).toString("base64url");
	await tx
		.update(agencyMembers)
		.set({
			tokenHash: hashToken(token),
			expiresAt: new Date(Date.now() + INVITE_DAYS * 864e5),
		})
		.where(eq(agencyMembers.id, m.id));
	// a new key each time, so "Send again" sends again; the old link stops working
	await queueMail(tx, {
		key: `invite:${m.id}:${hashToken(token).slice(0, 12)}`,
		toUserId: null,
		kind: "team_invite",
		data: { toEmail: m.email, toName: m.name, agencyName: agency.name, fromName: me.name, token },
	});
}

export const agencyRouter = {
	/** my agency and its team: the one I manage, or the one I am in; null if none */
	mine: protectedProcedure.handler(async ({ context: { db, me } }) => {
		const [mem] = await db
			.select({ agencyId: agencyMembers.agencyId, role: agencyMembers.role, status: agencyMembers.status })
			.from(agencyMembers)
			.where(eq(agencyMembers.userId, me.id));
		const managed = await db.query.agencies.findFirst({ where: eq(agencies.managerId, me.id) });
		const agency =
			managed ??
			(mem ? await db.query.agencies.findFirst({ where: eq(agencies.id, mem.agencyId) }) : undefined);
		if (!agency) return null;
		const manager = agency.managerId === me.id;
		const team = await db
			.select({
				id: agencyMembers.id,
				userId: agencyMembers.userId,
				name: agencyMembers.name,
				email: agencyMembers.email,
				role: agencyMembers.role,
				status: agencyMembers.status,
				expiresAt: agencyMembers.expiresAt,
				createdAt: agencyMembers.createdAt,
				agentStatus: agents.status,
			})
			.from(agencyMembers)
			.leftJoin(agents, eq(agents.userId, agencyMembers.userId))
			.where(eq(agencyMembers.agencyId, agency.id))
			.orderBy(asc(agencyMembers.createdAt));
		return {
			agency,
			manager,
			myStatus: manager ? "active" : (mem?.status ?? "active"),
			// a member sees the team, but not the addresses of people who have not joined
			team: manager ? team : team.filter((t) => t.status !== "invited").map((t) => ({ ...t, email: "" })),
		};
	}),

	/** an approved agent sets up an agency and becomes its manager */
	create: protectedProcedure
		.input(z.object({ name: short(120).min(2) }))
		.handler(async ({ context: { db, me }, input }) =>
			db.transaction(async (tx) => {
				if (!(await approvedAgent(tx, me.id)))
					throw cannot("Only an approved agent can set up an agency.");
				const inOne = await tx.query.agencyMembers.findFirst({ where: eq(agencyMembers.userId, me.id) });
				if (inOne) throw cannot("You are already in an agency. Leave it first.");
				try {
					const [a] = await tx
						.insert(agencies)
						.values({ managerId: me.id, name: input.name })
						.returning();
					if (!a) throw cannot("The agency could not be set up. Try again.");
					await tx.insert(agencyMembers).values({
						agencyId: a.id,
						userId: me.id,
						name: me.name,
						email: me.email,
						role: "manager",
						status: "active",
					});
					await log(tx, {
						actorId: me.id,
						action: "agency.created",
						subjectId: a.id,
						text: `${me.name} set up the agency ${a.name}`,
					});
					return a;
				} catch (e) {
					if (isUnique(e)) throw cannot("You already manage an agency.");
					throw e;
				}
			}),
		),

	update: protectedProcedure
		.input(
			z.object({
				name: short(120).min(2).optional(),
				tin: short(30).optional(),
				address: short(300).optional(),
				about: short(2000).optional(),
			}),
		)
		.handler(({ context: { db, me }, input }) =>
			db.transaction(async (tx) => {
				const a = await myAgency(tx, me);
				await tx.update(agencies).set(input).where(eq(agencies.id, a.id));
				return { ok: true };
			}),
		),

	invite: protectedProcedure
		.input(z.object({ name: short(80).min(2), email: z.string().trim().toLowerCase().email().max(200) }))
		.handler(({ context: { db, me }, input }) => {
			limit(`invite:${me.id}`, 30, 60 * 60);
			return db.transaction(async (tx) => {
				const a = await myAgency(tx, me);
				const n = await tx.$count(agencyMembers, eq(agencyMembers.agencyId, a.id));
				if (n >= MAX_MEMBERS) throw cannot(`An agency can have at most ${MAX_MEMBERS} people.`);
				const [m] = await tx
					.insert(agencyMembers)
					.values({ agencyId: a.id, name: input.name, email: input.email })
					.onConflictDoNothing({ target: [agencyMembers.agencyId, agencyMembers.email] })
					.returning();
				if (!m) throw cannot("This email is already on your team.");
				await sendInvite(tx, me, a, m);
				await log(tx, {
					actorId: me.id,
					action: "agency.invited",
					subjectId: a.id,
					text: `${me.name} invited ${input.name} to ${a.name}`,
				});
				return { id: m.id };
			});
		}),

	/** a new link for someone who has not joined; the old one stops working */
	resend: protectedProcedure.input(z.object({ id: memberId })).handler(({ context: { db, me }, input }) => {
		limit(`invite:${me.id}`, 30, 60 * 60);
		return db.transaction(async (tx) => {
			const a = await myAgency(tx, me);
			const m = await myMember(tx, a.id, input.id);
			if (m.status !== "invited") throw cannot(`${m.name} has already joined.`);
			await sendInvite(tx, me, a, m);
			return { ok: true };
		});
	}),

	/** cancel an invite, or take someone off the team; their homes stay theirs */
	remove: protectedProcedure.input(z.object({ id: memberId })).handler(({ context: { db, me }, input }) =>
		db.transaction(async (tx) => {
			const a = await myAgency(tx, me);
			const m = await myMember(tx, a.id, input.id);
			if (m.userId === me.id) throw cannot("You manage this agency, so you cannot remove yourself.");
			await tx.delete(agencyMembers).where(eq(agencyMembers.id, m.id));
			await log(tx, {
				actorId: me.id,
				action: m.status === "invited" ? "agency.invite_cancelled" : "agency.member_removed",
				subjectId: a.id,
				text: `${m.name} was taken off ${a.name}`,
			});
			return { ok: true };
		}),
	),

	/** pause or let back in; a paused member keeps their account but is not part of the team */
	setStatus: protectedProcedure
		.input(z.object({ id: memberId, status: z.enum(["active", "paused"]) }))
		.handler(({ context: { db, me }, input }) =>
			db.transaction(async (tx) => {
				const a = await myAgency(tx, me);
				const m = await myMember(tx, a.id, input.id);
				if (m.userId === me.id) throw cannot("You cannot pause yourself.");
				if (m.status === "invited") throw cannot(`${m.name} has not joined yet.`);
				await tx.update(agencyMembers).set({ status: input.status }).where(eq(agencyMembers.id, m.id));
				await log(tx, {
					actorId: me.id,
					action: input.status === "paused" ? "agency.member_paused" : "agency.member_active",
					subjectId: a.id,
					text: `${m.name} was ${input.status === "paused" ? "paused" : "let back in"} at ${a.name}`,
				});
				return { ok: true };
			}),
		),

	/** what the join page shows before the person accepts */
	peek: publicProcedure.input(z.object({ token: short(100) })).handler(async ({ context: { db }, input }) => {
		const [m] = await db
			.select({ name: agencyMembers.name, agency: agencies.name, from: user.name })
			.from(agencyMembers)
			.innerJoin(agencies, eq(agencies.id, agencyMembers.agencyId))
			.innerJoin(user, eq(user.id, agencies.managerId))
			.where(
				and(
					eq(agencyMembers.tokenHash, hashToken(input.token)),
					isNull(agencyMembers.userId),
					gt(agencyMembers.expiresAt, new Date()),
				),
			);
		if (!m) throw notFound("This invite");
		return m;
	}),

	/** accept an invite: the link works once, and the person must not be in another agency */
	join: protectedProcedure.input(z.object({ token: short(100) })).handler(({ context: { db, me }, input }) => {
		limit(`join:${me.id}`, 10, 60 * 60);
		return db.transaction(async (tx) => {
			const [m] = await tx
				.select()
				.from(agencyMembers)
				.where(eq(agencyMembers.tokenHash, hashToken(input.token)))
				.for("update");
			if (!m || m.userId || !m.expiresAt || m.expiresAt < new Date())
				throw cannot("This invite has expired or was already used. Ask for a new one.");
			const other = await tx.query.agencyMembers.findFirst({
				where: and(eq(agencyMembers.userId, me.id), ne(agencyMembers.id, m.id)),
			});
			if (other) throw cannot("You are already in an agency. Leave it first.");
			await tx
				.update(agencyMembers)
				.set({ userId: me.id, status: "active", tokenHash: null, expiresAt: null, name: me.name || m.name })
				.where(eq(agencyMembers.id, m.id));
			await log(tx, {
				actorId: me.id,
				action: "agency.joined",
				subjectId: m.agencyId,
				text: `${me.name || me.email} joined the agency`,
			});
			const agency = await tx.query.agencies.findFirst({ where: eq(agencies.id, m.agencyId) });
			if (agency)
				await queueMail(tx, {
					key: `team:${m.id}:joined`,
					toUserId: agency.managerId,
					kind: "team_joined",
					data: { memberName: me.name || m.name, agencyName: agency.name },
					delay: 0,
				});
			return { agent: await approvedAgent(tx, me.id) };
		});
	}),

	/** a member leaves their agency; the manager cannot leave the agency they manage */
	leave: protectedProcedure.handler(({ context: { db, me } }) =>
		db.transaction(async (tx) => {
			const [m] = await tx.select().from(agencyMembers).where(eq(agencyMembers.userId, me.id)).for("update");
			if (!m) throw notFound("Your agency");
			if (m.role === "manager") {
				const managed = await tx.query.agencies.findFirst({ where: eq(agencies.managerId, me.id) });
				if (managed?.id === m.agencyId) throw cannot("You manage this agency, so you cannot leave it.");
			}
			await tx.delete(agencyMembers).where(eq(agencyMembers.id, m.id));
			return { ok: true };
		}),
	),
};
