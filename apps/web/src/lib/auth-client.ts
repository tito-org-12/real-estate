/* Sign-in with a 6-digit code by email (better-auth emailOTP, set up in packages/auth).
   The calls go to this website's own /api/auth, which next.config.ts passes to the API server,
   so the cookie belongs to this website (Safari blocks cookies set by another site). */
import { emailOTPClient, inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
	baseURL:
		typeof window === "undefined"
			? process.env.SITE_URL || "http://localhost:3001"
			: window.location.origin,
	plugins: [
		emailOTPClient(),
		inferAdditionalFields({
			user: {
				phone: { type: "string", required: false },
				lang: { type: "string", required: false },
			},
		}),
	],
});
