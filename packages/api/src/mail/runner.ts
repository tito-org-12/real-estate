/* Sends the emails that are due. Called each minute by apps/server. Each job is taken with
   FOR UPDATE SKIP LOCKED, so two servers never send the same job; Resend's Idempotency-Key also
   stops a second send if a server dies after sending but before saving. */
import { sendMail } from "@my-better-t-app/auth/mail";
import type { Db } from "@my-better-t-app/db";
import { emailJobs, notifications, user } from "@my-better-t-app/db/schema";
import { eq, sql } from "drizzle-orm";
import type { PgUpdateSetSource } from "drizzle-orm/pg-core";
import { wanted } from "./alerts";
import { noteOf, render } from "./templates";

const MAX_ATTEMPTS = 5;
const BATCH = 20;

/** returns how many jobs it looked at */
export async function runMailJobs(db: Db): Promise<number> {
	let seen = 0;
	for (let i = 0; i < BATCH; i++) {
		const more = await db.transaction(async (tx) => {
			const [job] = await tx
				.select()
				.from(emailJobs)
				.where(
					sql`${emailJobs.sentAt} is null and ${emailJobs.doneAt} is null and ${emailJobs.sendAfter} <= now()`,
				)
				.orderBy(emailJobs.sendAfter)
				.limit(1)
				.for("update", { skipLocked: true });
			if (!job) return false;
			seen++;
			const done = (set: PgUpdateSetSource<typeof emailJobs>) =>
				tx.update(emailJobs).set(set).where(eq(emailJobs.id, job.id));

			// an invite goes to an address that may have no account yet: data.toEmail
			const to = job.toUserId
				? await tx.query.user.findFirst({
						where: eq(user.id, job.toUserId),
						columns: { id: true, name: true, email: true, lang: true, suspendedAt: true, alerts: true },
					})
				: typeof job.data.toEmail === "string"
					? {
							id: "",
							name: typeof job.data.toName === "string" ? job.data.toName : "",
							email: job.data.toEmail,
							lang: "rw" as const,
							suspendedAt: null,
							alerts: {},
						}
					: undefined;
			if (!to || to.suspendedAt) {
				await done({ doneAt: new Date(), lastError: "no one to send to" });
				return true;
			}
			try {
				const mail = await render(db, job.kind, job.data, to);
				if (!mail) {
					await done({ doneAt: new Date(), lastError: "not needed" });
					return true;
				}
				// the bell gets a line once, on the first try, even if the email itself is switched off
				const note = to.id && job.attempts === 0 ? noteOf(job.kind, job.data, to.lang) : null;
				if (note) await tx.insert(notifications).values({ userId: to.id, kind: job.kind, ...note });
				if (!wanted(job.kind, to.alerts)) {
					await done({ doneAt: new Date(), attempts: 1, lastError: "switched off" });
					return true;
				}
				await sendMail({ to: to.email, subject: mail.subject, text: mail.text, key: job.key });
				// an invite link works like a password: once it is sent, the queue keeps no copy
				const { token: _sent, ...kept } = job.data;
				await done({ sentAt: new Date(), attempts: job.attempts + 1, data: kept });
			} catch (e) {
				const attempts = job.attempts + 1;
				const msg = e instanceof Error ? e.message : String(e);
				// wait 1, 4, 9, 16 minutes, then give up
				await done(
					attempts >= MAX_ATTEMPTS
						? { attempts, lastError: msg, doneAt: new Date() }
						: {
								attempts,
								lastError: msg,
								sendAfter: sql`now() + make_interval(mins => ${attempts * attempts})`,
							},
				);
				console.error(`[mail] job ${job.id} (${job.kind}) failed: ${msg}`);
			}
			return true;
		});
		if (!more) break;
	}
	return seen;
}
