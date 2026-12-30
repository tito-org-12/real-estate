/* The server's settings, checked before anything else loads. A missing secret stops the start
   instead of failing later for a visitor. See apps/server/.env.example. */
import { z } from "zod";

const prod = process.env.NODE_ENV === "production";
const inProd = (s: z.ZodString) => (prod ? s : s.optional());

const schema = z.object({
	NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
	PORT: z.coerce.number().int().default(3000),
	DATABASE_URL: z.string().url(),
	BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
	/** the website's address: the website passes /api/auth and /rpc to this server */
	BETTER_AUTH_URL: z.string().url(),
	/** the website's address, for links in emails */
	SITE_URL: inProd(z.string().url()),
	CORS_ORIGIN: z.string().optional(),
	RESEND_API_KEY: inProd(z.string().min(1)),
	MAIL_FROM: inProd(z.string().min(3)),
	CLOUDINARY_CLOUD_NAME: inProd(z.string().min(1)),
	CLOUDINARY_API_KEY: inProd(z.string().min(1)),
	CLOUDINARY_API_SECRET: inProd(z.string().min(1)),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
	console.error("The server cannot start. Fix these settings in apps/server/.env:");
	for (const issue of parsed.error.issues)
		console.error(`  ${issue.path.join(".")}: ${issue.message}`);
	process.exit(1);
}

export const env = parsed.data;
