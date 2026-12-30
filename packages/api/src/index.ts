import { twoStepSessions } from "@my-better-t-app/db/schema";
import { ORPCError, os } from "@orpc/server";
import { eq } from "drizzle-orm";
import type { Context, Me } from "./context";
import { getSettings } from "./lib/settings";
import { type AdminPage, can } from "./permissions";

export const o = os.$context<Context>();

/* While Admin settings say the website is closed, only staff can use the API. These calls stay open
   so the website can show its notice and staff can still sign in and reach Admin. */
const OPEN_WHEN_CLOSED = new Set(["health", "site.status", "me.get", "twoStep.status", "twoStep.start", "twoStep.verify"]);

export const publicProcedure = o.use(async ({ context, path, next }) => {
	if (!context.me?.staffRole && !OPEN_WHEN_CLOSED.has(path.join("."))) {
		const s = await getSettings(context.db);
		if (s.closed)
			throw new ORPCError("SERVICE_UNAVAILABLE", {
				message: "Imitungo Market is closed for repairs. Try again soon.",
			});
	}
	return next();
});

/** signed in, and not suspended */
export const protectedProcedure = publicProcedure.use(async ({ context, next }) => {
	const me = context.me;
	if (!me) throw new ORPCError("UNAUTHORIZED", { message: "Sign in first." });
	if (me.suspendedAt)
		throw new ORPCError("FORBIDDEN", {
			message: "This account is suspended.",
		});
	return next({ context: { ...context, me: me as Me } });
});

/** this session gave a code from the authenticator app */
export async function sessionChecked(context: Context) {
	if (!context.sessionId) return false;
	const row = await context.db.query.twoStepSessions.findFirst({
		where: eq(twoStepSessions.sessionId, context.sessionId),
		columns: { sessionId: true },
	});
	return !!row;
}

/** a staff member whose role can open this Admin page (packages/api/src/permissions.ts); with
    two-step sign-in on, only after this session gave a code */
export const staffProcedure = (page: AdminPage) =>
	protectedProcedure.use(async ({ context, next }) => {
		if (!can(context.me.staffRole, page))
			throw new ORPCError("FORBIDDEN", {
				message: "Your role cannot do this.",
			});
		if ((await getSettings(context.db)).twoStep && !(await sessionChecked(context)))
			throw new ORPCError("FORBIDDEN", {
				message: "Give the code from your authenticator app first.",
				data: { twoStep: true },
			});
		return next();
	});
