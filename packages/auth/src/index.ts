/* Sign-in: a 6-digit code sent by email (no passwords). The website passes /api/auth/* to this server
   (apps/web/next.config.ts), so the cookie belongs to the website and works in Safari too. */
import { db } from "@my-better-t-app/db";
import * as schema from "@my-better-t-app/db/schema";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { emailOTP } from "better-auth/plugins";
import { eq } from "drizzle-orm";
import { sendMail } from "./mail";

const MINUTE = 60;

/* at most 5 codes an hour for one email address, on top of the limit for each IP address below.
   Kept in memory: right for one server. With more servers, move it to the database. */
const sentTo = new Map<string, number[]>();
function tooMany(email: string) {
	const now = Date.now();
	const recent = (sentTo.get(email) ?? []).filter((t) => now - t < 3600_000);
	if (recent.length >= 5) return true;
	recent.push(now);
	sentTo.set(email, recent);
	if (sentTo.size > 50_000) sentTo.clear();
	return false;
}

const suspended = async (where: { id?: string; email?: string }) => {
	const row = await db.query.user.findFirst({
		where: where.id
			? eq(schema.user.id, where.id)
			: eq(schema.user.email, where.email ?? ""),
		columns: { suspendedAt: true },
	});
	return !!row?.suspendedAt;
};

export const auth = betterAuth({
	/** the website's address: cookies and links are made for it */
	baseURL: process.env.BETTER_AUTH_URL,
	secret: process.env.BETTER_AUTH_SECRET,
	database: drizzleAdapter(db, { provider: "pg", schema }),
	trustedOrigins: (process.env.CORS_ORIGIN || "")
		.split(",")
		.map((x) => x.trim())
		.filter(Boolean),
	emailAndPassword: { enabled: false },
	session: {
		expiresIn: 30 * 24 * 60 * MINUTE,
		updateAge: 24 * 60 * MINUTE,
	},
	user: {
		additionalFields: {
			phone: { type: "string", required: false, input: true },
			lang: { type: "string", required: false, input: true, defaultValue: "rw" },
			// never set from outside: only the make-admin command and Admin change these
			staffRole: { type: "string", required: false, input: false },
			suspendedAt: { type: "date", required: false, input: false },
		},
	},
	rateLimit: {
		enabled: true,
		window: MINUTE,
		max: 100,
		customRules: {
			"/email-otp/send-verification-otp": { window: 10 * MINUTE, max: 5 },
			"/sign-in/email-otp": { window: 5 * MINUTE, max: 10 },
		},
	},
	advanced: {
		// the website passes the visitor's address along
		ipAddress: { ipAddressHeaders: ["x-forwarded-for", "x-real-ip"] },
	},
	databaseHooks: {
		user: {
			create: {
				// a staff role given in Admin before this person had an account (staff_invites)
				after: async (u) => {
					const email = u.email.trim().toLowerCase();
					await db.transaction(async (tx) => {
						const [invite] = await tx
							.delete(schema.staffInvites)
							.where(eq(schema.staffInvites.email, email))
							.returning();
						if (invite)
							await tx.update(schema.user).set({ staffRole: invite.role }).where(eq(schema.user.id, u.id));
					});
				},
			},
		},
		session: {
			create: {
				before: async (s) => {
					if (await suspended({ id: s.userId }))
						throw new APIError("FORBIDDEN", {
							message: "This account is suspended.",
						});
				},
			},
		},
	},
	plugins: [
		emailOTP({
			otpLength: 6,
			expiresIn: 5 * MINUTE,
			allowedAttempts: 3,
			storeOTP: "hashed",
			async sendVerificationOTP({ email, otp, type }) {
				if (type !== "sign-in") return;
				const to = email.trim().toLowerCase();
				if (tooMany(to))
					throw new APIError("TOO_MANY_REQUESTS", {
						message: "Too many codes. Try again in an hour.",
					});
				// a suspended person gets no code, and is not told why
				if (await suspended({ email: to })) return;
				// the code goes at once, not through the email queue
				await sendMail({
					to,
					subject: `${otp} ni kode yawe | ${otp} is your code`,
					text: [
						`Kode yawe yo kwinjira muri Imitungo Market ni ${otp}.`,
						"Imara iminota 5. Ntuyihe undi muntu.",
						"",
						`Your Imitungo Market sign-in code is ${otp}.`,
						"It works for 5 minutes. Do not share it with anyone.",
						"",
						"Niba atari wowe wayisabye, wirengagize ubu butumwa. If you did not ask for it, ignore this email.",
					].join("\n"),
				});
			},
		}),
	],
});

export type Session = typeof auth.$Infer.Session;
