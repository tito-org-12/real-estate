/* The signed-in person: who they are, and the name, phone and language they give after the first sign-in. */
import { agencies, agencyMembers, agents, homes, user } from "@my-better-t-app/db/schema";
import { and, eq, isNull, ne, or, type SQL, sql } from "drizzle-orm";
import { type Alert, ALERTS } from "../mail/alerts";
import { z } from "zod";
import { protectedProcedure, publicProcedure } from "../index";
import { cannot } from "../lib/errors";
import { ADMIN_PAGES, can } from "../permissions";

/** a Rwandan mobile number, written the same way every time: +2507XXXXXXXX */
export function rwPhone(raw: string): string | null {
	const digits = raw.replace(/[\s().-]/g, "").replace(/^\+/, "");
	const m = /^(?:250|0)?(7[2389]\d{7})$/.exec(digits);
	return m ? `+250${m[1]}` : null;
}

export const meRouter = {
	/** null when signed out */
	get: publicProcedure.handler(async ({ context: { db, me } }) => {
		if (!me) return null;
		// the roles this person really has: buyer always; owner with a home they listed themselves;
		// agent once approved; agency when they manage one
		const [owned, agent, managed, member, row] = await Promise.all([
			db.query.homes.findFirst({
				where: and(eq(homes.ownerId, me.id), or(isNull(homes.agentId), ne(homes.agentId, me.id))),
				columns: { id: true },
			}),
			db.query.agents.findFirst({ where: eq(agents.userId, me.id), columns: { status: true, slug: true } }),
			db.query.agencies.findFirst({ where: eq(agencies.managerId, me.id), columns: { id: true } }),
			db.query.agencyMembers.findFirst({
				where: eq(agencyMembers.userId, me.id),
				columns: { status: true },
			}),
			db.query.user.findFirst({ where: eq(user.id, me.id), columns: { alerts: true } }),
		]);
		const roles: ("buyer" | "owner" | "agent" | "agency")[] = ["buyer"];
		if (owned) roles.push("owner");
		if (agent?.status === "approved") roles.push("agent");
		if (managed) roles.push("agency");
		return {
			roles,
			/** applied, approved or suspended; null if they never applied */
			agentStatus: agent?.status ?? null,
			agentSlug: agent?.status === "approved" ? agent.slug : null,
			/** in an agency (as a member or its manager) */
			inAgency: !!member,
			id: me.id,
			name: me.name,
			email: me.email,
			phone: me.phone,
			lang: me.lang,
			staffRole: me.staffRole,
			suspended: !!me.suspendedAt,
			/** the alert switches; a missing one is on */
			alerts: { ...Object.fromEntries(ALERTS.map((k) => [k, true])), ...row?.alerts } as Record<Alert, boolean>,
			/** the Admin pages this person may open; empty for everyone who is not staff */
			adminPages: ADMIN_PAGES.filter((p) => can(me.staffRole, p)),
			/** ask for a name and phone before anything else */
			needsProfile: !me.name || !me.phone,
		};
	}),

	update: protectedProcedure
		.input(
			z.object({
				name: z.string().trim().min(2).max(80).optional(),
				phone: z.string().trim().max(30).optional(),
				lang: z.enum(["rw", "en"]).optional(),
				/** only the switches given change */
				alerts: z.partialRecord(z.enum(ALERTS), z.boolean()).optional(),
			}),
		)
		.handler(async ({ context: { db, me }, input }) => {
			const set: Omit<Partial<typeof user.$inferInsert>, "alerts"> & { alerts?: SQL } = {};
			if (input.name !== undefined) set.name = input.name;
			if (input.lang !== undefined) set.lang = input.lang;
			if (input.phone !== undefined) {
				const phone = rwPhone(input.phone);
				if (!phone)
					throw cannot("Write a Rwandan mobile number, for example 078 123 4567.");
				set.phone = phone;
			}
			if (input.alerts && Object.keys(input.alerts).length)
				// merged in the database, so two tabs changing different switches both keep theirs
				set.alerts = sql`${user.alerts} || ${JSON.stringify(input.alerts)}::jsonb`;
			if (Object.keys(set).length)
				await db.update(user).set(set).where(eq(user.id, me.id));
			return { ok: true };
		}),
};
