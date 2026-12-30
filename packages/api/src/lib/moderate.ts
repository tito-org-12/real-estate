/* Hiding a home and suspending a person: used by Admin homes, Admin users and Admin reports, so each
   way does the same thing and writes the same log line. Both run inside the caller's transaction. */
import type { Tx } from "@my-better-t-app/db";
import { homes, session, user } from "@my-better-t-app/db/schema";
import { and, eq, sql } from "drizzle-orm";
import type { Me } from "../context";
import { staffCan } from "../homes/status";
import { lockHome, prevOf, sameVersion } from "../homes/write";
import { cannot, notFound } from "./errors";
import { log } from "./log";
import { queueMail } from "./mail";

/** the reason on homes hidden because their owner was suspended, so Restore shows only those again */
export const OWNER_SUSPENDED = "The owner's account is suspended.";

/** take a live home off the site; version is checked when the staff member saw one */
export async function hideHome(tx: Tx, me: Me, homeId: string, reason: string, version?: number) {
	const h = await lockHome(tx, homeId);
	if (version !== undefined) sameVersion(h, version);
	if (h.status === "hidden") return { id: h.id, version: h.version, status: "hidden" as const };
	if (!staffCan(h.status, "hidden")) throw cannot("This home cannot be hidden now.");
	const v = h.version + 1;
	await tx.update(homes).set({ status: "hidden", reason, version: v }).where(eq(homes.id, h.id));
	const mailKey = await queueMail(tx, {
		key: `home:${h.id}:hidden:${v}`,
		toUserId: h.ownerId,
		kind: "home_hidden",
		data: { homeId: h.id, homeTitle: h.title, reason },
	});
	await log(tx, {
		actorId: me.id,
		action: "home.hidden",
		subjectId: h.id,
		text: `${h.title} was hidden: ${reason}`,
		prev: prevOf(h, ["status", "reason"]),
		mailKey,
	});
	return { id: h.id, version: v, status: "hidden" as const };
}

/** sign the person out everywhere and hide their live homes */
export async function suspendUser(tx: Tx, me: Me, userId: string, reason: string) {
	if (userId === me.id) throw cannot("You cannot suspend yourself.");
	const [u] = await tx.select().from(user).where(eq(user.id, userId)).for("update");
	if (!u) throw notFound("This person");
	// only an admin can suspend staff
	if (u.staffRole && me.staffRole !== "admin") throw cannot("Only an admin can suspend a staff member.");
	if (u.suspendedAt) return { id: u.id, suspended: true, homesHidden: 0 };
	await tx.update(user).set({ suspendedAt: new Date() }).where(eq(user.id, u.id));
	await tx.delete(session).where(eq(session.userId, u.id));
	const hidden = await tx
		.update(homes)
		.set({ status: "hidden", reason: OWNER_SUSPENDED, version: sql`${homes.version} + 1` })
		.where(and(eq(homes.ownerId, u.id), eq(homes.status, "live")))
		.returning({ id: homes.id });
	await log(tx, {
		actorId: me.id,
		action: "user.suspended",
		subjectId: u.id,
		text: `${u.name || u.email} was suspended (${hidden.length} homes hidden): ${reason}`,
	});
	return { id: u.id, suspended: true, homesHidden: hidden.length };
}
