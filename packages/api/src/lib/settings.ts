/* The rules in Admin settings. One row in the database, read through zod so a missing or old value
   takes its default. Kept for 1 minute on each server: a change reaches every server within a minute. */
import type { Db, Tx } from "@my-better-t-app/db";
import { settings } from "@my-better-t-app/db/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";

const hours = z.number().int().min(1).max(720);
export const settingsShape = z.object({
	/** targets: Admin shows what waits longer */
	homeHours: hours.default(24),
	agentHours: hours.default(48),
	/** owner requests: how long agents have to answer, and how many agents one request asks */
	replyHours: hours.default(48),
	maxAgents: z.number().int().min(1).max(10).default(3),
	/** Become an agent asks for the national ID and its photo */
	needId: z.boolean().default(true),
	/** new homes from trusted agents go live without the check */
	auto: z.boolean().default(false),
	/** the website shows a notice; only staff can use the API */
	closed: z.boolean().default(false),
	/** staff must give a code from an authenticator app */
	twoStep: z.boolean().default(false),
	/** charge for plans (packages/api/src/plans.ts); off during the launch */
	billing: z.boolean().default(false),
});
export type Settings = z.infer<typeof settingsShape>;

const KEEP_MS = 60_000;
let cached: { at: number; value: Settings } | null = null;

export async function getSettings(db: Db | Tx, fresh = false): Promise<Settings> {
	if (!fresh && cached && Date.now() - cached.at < KEEP_MS) return cached.value;
	const row = await db.query.settings.findFirst({ where: eq(settings.id, 1) });
	const parsed = settingsShape.safeParse(row?.data ?? {});
	// a stored value that no longer fits (an old version) falls back to the defaults, never breaks the site
	const value = parsed.success ? parsed.data : settingsShape.parse({});
	cached = { at: Date.now(), value };
	return value;
}

export async function saveSettings(db: Db | Tx, value: Settings, by: string) {
	await db
		.insert(settings)
		.values({ id: 1, data: value, updatedBy: by })
		.onConflictDoUpdate({ target: settings.id, set: { data: value, updatedBy: by, updatedAt: new Date() } });
	cached = { at: Date.now(), value };
}
