/* Admin staff, Admin settings, the website's open/closed notice, and two-step sign-in for staff. */
import { staffInvites, twoStep, twoStepSessions, user } from "@my-better-t-app/db/schema";
import { ORPCError } from "@orpc/server";
import { asc, eq, isNotNull, sql } from "drizzle-orm";
import { z } from "zod";
import { protectedProcedure, publicProcedure, sessionChecked, staffProcedure } from "../index";
import { cannot, notFound } from "../lib/errors";
import { limit } from "../lib/limit";
import { log } from "../lib/log";
import { queueMail } from "../lib/mail";
import { getSettings, saveSettings, settingsShape } from "../lib/settings";
import { checkCode, newSecret, otpauth, seal, unseal } from "../lib/totp";
import { CAN, STAFF_ROLES } from "../permissions";

const role = z.enum(STAFF_ROLES);
const id = z.string().max(64);
const team = staffProcedure("staff");

export const siteRouter = {
	/** the website reads this (kept 1 minute) to show its notice */
	status: publicProcedure.handler(async ({ context: { db } }) => {
		const s = await getSettings(db);
		return { closed: s.closed, maxAgents: s.maxAgents, replyHours: s.replyHours, needId: s.needId };
	}),
};

export const staffTeamRouter = {
	/** staff members, then invites waiting for a first sign-in */
	list: team.handler(async ({ context: { db } }) => {
		const [members, invites, apps] = await Promise.all([
			db
				.select({ id: user.id, name: user.name, email: user.email, role: user.staffRole })
				.from(user)
				.where(isNotNull(user.staffRole))
				.orderBy(asc(user.name)),
			db.select().from(staffInvites).orderBy(asc(staffInvites.createdAt)),
			db.select({ userId: twoStep.userId }).from(twoStep).where(isNotNull(twoStep.confirmedAt)),
		]);
		const withApp = new Set(apps.map((a) => a.userId));
		return {
			members: members.map((m) => ({ ...m, role: m.role as z.infer<typeof role>, twoStep: withApp.has(m.id) })),
			invites,
			/** what each role can open, from permissions.ts, for the table under the list */
			can: CAN,
		};
	}),

	/** give a role by email: at once if they have an account, else at their first sign-in */
	invite: team
		.input(z.object({ name: z.string().trim().max(80).default(""), email: z.email().trim().toLowerCase().max(200), role }))
		.handler(({ context: { db, me }, input }) =>
			db.transaction(async (tx) => {
				const [u] = await tx
					.select()
					.from(user)
					.where(sql`lower(${user.email}) = ${input.email}`)
					.for("update");
				if (u) {
					if (u.staffRole) throw cannot("This person is already staff. Change their role instead.");
					if (u.suspendedAt) throw cannot("This account is suspended. Restore it first.");
					await tx.update(user).set({ staffRole: input.role }).where(eq(user.id, u.id));
					await queueMail(tx, {
						key: `staff:${u.id}:added:${Date.now()}`,
						toUserId: u.id,
						kind: "staff_added",
						data: { role: input.role, fromName: me.name },
						delay: 0,
					});
					await log(tx, { actorId: me.id, action: "staff.added", subjectId: u.id, text: `${u.name || u.email} became ${input.role}` });
					return { added: true };
				}
				await tx
					.insert(staffInvites)
					.values({ email: input.email, name: input.name, role: input.role, invitedBy: me.id })
					.onConflictDoUpdate({ target: staffInvites.email, set: { role: input.role, name: input.name, invitedBy: me.id } });
				await queueMail(tx, {
					key: `staff-invite:${input.email}:${Date.now()}`,
					toUserId: null,
					kind: "staff_invite",
					data: { toEmail: input.email, toName: input.name, role: input.role, fromName: me.name },
					delay: 0,
				});
				await log(tx, { actorId: me.id, action: "staff.invited", subjectId: input.email, text: `${input.email} was invited as ${input.role}` });
				return { added: false };
			}),
		),

	cancelInvite: team.input(z.object({ email: z.string().toLowerCase().max(200) })).handler(async ({ context: { db, me }, input }) => {
		await db.delete(staffInvites).where(eq(staffInvites.email, input.email));
		await log(db, { actorId: me.id, action: "staff.invite_cancelled", subjectId: input.email, text: `Invite for ${input.email} cancelled` });
		return { ok: true };
	}),

	/** change a role, or remove from staff (role null). There is always at least one admin */
	setRole: team.input(z.object({ id, role: role.nullable() })).handler(({ context: { db, me }, input }) =>
		db.transaction(async (tx) => {
			if (input.id === me.id) throw cannot("Ask another admin to change your own role.");
			// every admin row is locked, so two admins removing each other at once cannot leave none
			const admins = await tx.select({ id: user.id }).from(user).where(eq(user.staffRole, "admin")).for("update");
			const [u] = await tx.select().from(user).where(eq(user.id, input.id)).for("update");
			if (!u?.staffRole) throw notFound("This staff member");
			if (u.staffRole === "admin" && input.role !== "admin" && admins.length <= 1)
				throw cannot("Imitungo Market needs at least one admin.");
			await tx.update(user).set({ staffRole: input.role }).where(eq(user.id, u.id));
			if (!input.role) {
				// their next Admin visit asks for nothing: they are not staff any more
				await tx.delete(twoStep).where(eq(twoStep.userId, u.id));
			}
			await log(tx, {
				actorId: me.id,
				action: input.role ? "staff.role_changed" : "staff.removed",
				subjectId: u.id,
				text: input.role ? `${u.name || u.email} is now ${input.role}` : `${u.name || u.email} was removed from staff`,
			});
			return { ok: true };
		}),
	),

	/** a staff member lost their phone: they set up the app again at their next sign-in */
	resetTwoStep: team.input(z.object({ id })).handler(async ({ context: { db, me }, input }) => {
		if (input.id === me.id) throw cannot("Ask another admin to reset your own two-step sign-in.");
		await db.delete(twoStep).where(eq(twoStep.userId, input.id));
		await log(db, { actorId: me.id, action: "staff.two_step_reset", subjectId: input.id, text: "Two-step sign-in was reset" });
		return { ok: true };
	}),
};

export const settingsRouter = {
	/** every staff member reads them (Admin shows what is late); only an admin saves */
	get: staffProcedure("home").handler(({ context: { db } }) => getSettings(db, true)),
	save: staffProcedure("settings").input(settingsShape).handler(async ({ context: { db, me }, input }) => {
		const before = await getSettings(db, true);
		await saveSettings(db, input, me.id);
		const changed = (Object.keys(input) as (keyof typeof input)[]).filter((k) => input[k] !== before[k]);
		if (changed.length)
			await log(db, {
				actorId: me.id,
				action: "settings.saved",
				subjectId: "settings",
				text: `Settings changed: ${changed.map((k) => `${k} ${String(before[k])} → ${String(input[k])}`).join(", ")}`,
			});
		return input;
	}),
};

/* two-step sign-in: open to any staff member (staffProcedure would ask for the code it sets up) */
const staffOnly = protectedProcedure.use(({ context, next }) => {
	if (!context.me.staffRole) throw new ORPCError("FORBIDDEN", { message: "Only staff use two-step sign-in." });
	return next();
});

export const twoStepRouter = {
	status: staffOnly.handler(async ({ context }) => {
		const row = await context.db.query.twoStep.findFirst({ where: eq(twoStep.userId, context.me.id) });
		return {
			required: (await getSettings(context.db)).twoStep,
			set: !!row?.confirmedAt,
			checked: await sessionChecked(context),
		};
	}),

	/** a new secret to type into the app; refused once an app is set up (an admin resets it) */
	start: staffOnly.handler(async ({ context: { db, me } }) => {
		limit(`two-step-start:${me.id}`, 10, 60 * 60);
		const row = await db.query.twoStep.findFirst({ where: eq(twoStep.userId, me.id) });
		if (row?.confirmedAt) throw cannot("Your app is already set up. Ask an admin to reset it if you lost it.");
		const secret = newSecret();
		await db
			.insert(twoStep)
			.values({ userId: me.id, secret: seal(secret) })
			.onConflictDoUpdate({ target: twoStep.userId, set: { secret: seal(secret), lastStep: 0, createdAt: new Date() } });
		return { secret: secret.replace(/(.{4})/g, "$1 ").trim(), link: otpauth(secret, me.email) };
	}),

	/** the code from the app: the first one also confirms the setup; this session is then checked */
	verify: staffOnly.input(z.object({ code: z.string().max(12) })).handler(({ context: { db, me, sessionId }, input }) => {
		limit(`two-step:${me.id}`, 5, 10 * 60);
		if (!sessionId) throw cannot("Sign in again.");
		return db.transaction(async (tx) => {
			const [row] = await tx.select().from(twoStep).where(eq(twoStep.userId, me.id)).for("update");
			if (!row) throw cannot("Set up your authenticator app first.");
			const step = checkCode(unseal(row.secret), input.code, row.lastStep);
			if (step === null) throw cannot("This code is not right. Use the newest code in your app.");
			await tx
				.update(twoStep)
				.set({ lastStep: step, confirmedAt: row.confirmedAt ?? new Date() })
				.where(eq(twoStep.userId, me.id));
			await tx.insert(twoStepSessions).values({ sessionId }).onConflictDoNothing();
			if (!row.confirmedAt)
				await log(tx, { actorId: me.id, action: "staff.two_step_set", subjectId: me.id, text: "Set up two-step sign-in" });
			return { ok: true };
		});
	}),
};
