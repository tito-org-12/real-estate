/* The API server (Render). The website passes /api/auth/* and /rpc/* here (apps/web/next.config.ts),
   so the sign-in cookie belongs to the website's own address. */
import "dotenv/config";
// first: stop with a clear message if a setting is missing (a bare import keeps its place when sorted)
import "./env";
import { createContext } from "@my-better-t-app/api/context";
import { runMailJobs } from "@my-better-t-app/api/mail/runner";
import { runSearchAlerts } from "@my-better-t-app/api/routers/alerts";
import { markNoReply } from "@my-better-t-app/api/routers/owner-requests";
import { appRouter } from "@my-better-t-app/api/routers/index";
import { auth } from "@my-better-t-app/auth";
import { db, pool } from "@my-better-t-app/db";
import { serve } from "@hono/node-server";
import { OpenAPIHandler } from "@orpc/openapi/fetch";
import { OpenAPIReferencePlugin } from "@orpc/openapi/plugins";
import { ORPCError, onError } from "@orpc/server";
import { RPCHandler } from "@orpc/server/fetch";
import { ZodToJsonSchemaConverter } from "@orpc/zod/zod4";
import { sql } from "drizzle-orm";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import cron from "node-cron";
import { env } from "./env";
import { cleanUnusedPhotos } from "./jobs/cleanup";

const prod = env.NODE_ENV === "production";
const app = new Hono();

/** errors we meant (a wrong code, a refused change) are not logged as failures */
function logError(error: unknown) {
	if (error instanceof ORPCError && error.status < 500) return;
	console.error(error);
}

const rpcHandler = new RPCHandler(appRouter, { interceptors: [onError(logError)] });

// the API reference shows every call: useful while building, not for the public
const apiHandler = prod
	? null
	: new OpenAPIHandler(appRouter, {
			plugins: [new OpenAPIReferencePlugin({ schemaConverters: [new ZodToJsonSchemaConverter()] })],
			interceptors: [onError(logError)],
		});

/** the visitor's address, for limits. The first address in X-Forwarded-For is the one the request
    started from; a visitor can write it themselves, so it only ever loosens their own limit */
function ipOf(headers: Headers) {
	const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
	return forwarded || headers.get("x-real-ip") || "unknown";
}

app.use(logger());
if (env.CORS_ORIGIN)
	app.use(
		"/*",
		cors({
			origin: env.CORS_ORIGIN.split(",").map((s) => s.trim()),
			allowMethods: ["GET", "POST", "OPTIONS"],
			allowHeaders: ["Content-Type"],
			credentials: true,
		}),
	);

app.on(["POST", "GET"], "/api/auth/*", (c) => auth.handler(c.req.raw));

/** Render's health check: the server answers and the database too */
app.get("/health", async (c) => {
	try {
		await db.execute(sql`select 1`);
		return c.json({ status: "ok" });
	} catch {
		return c.json({ status: "database unavailable" }, 503);
	}
});

app.use("/*", async (c, next) => {
	const isRpc = c.req.path.startsWith("/rpc");
	const isRef = !!apiHandler && c.req.path.startsWith("/api-reference");
	if (!isRpc && !isRef) return next();
	const context = await createContext({ headers: c.req.raw.headers, ip: ipOf(c.req.raw.headers) });
	if (isRpc) {
		const r = await rpcHandler.handle(c.req.raw, { prefix: "/rpc", context });
		if (r.matched) return c.newResponse(r.response.body, r.response);
	} else if (apiHandler) {
		const r = await apiHandler.handle(c.req.raw, { prefix: "/api-reference", context });
		if (r.matched) return c.newResponse(r.response.body, r.response);
	}
	return next();
});

app.get("/", (c) => c.text("Imitungo Market API"));

/* jobs. Each run waits for the one before; with two servers, SKIP LOCKED keeps them apart */
let mailing = false;
const mailTimer = setInterval(async () => {
	if (mailing) return;
	mailing = true;
	try {
		await runMailJobs(db);
	} catch (e) {
		console.error("[mail] run failed", e);
	} finally {
		mailing = false;
	}
}, 60_000);

// every 10 minutes: agents who did not answer an owner request in time. It changes only rows still
// "waiting", so two servers, or a run after a crash, do no harm
const noReply = cron.schedule("*/10 * * * *", async () => {
	try {
		const n = await markNoReply(db);
		if (n) console.log(`[requests] ${n} agents marked "no reply"`);
	} catch (e) {
		console.error("[requests] no-reply run failed", e);
	}
});

// saved searches: "straight away" every 5 minutes, daily at 07:00, weekly on Monday at 07:00 (Kigali).
// Each search is locked while it is sent and its lastSentAt moves in the same transaction
const searchRun = (kind: "instant" | "daily" | "weekly") => async () => {
	try {
		const n = await runSearchAlerts(db, kind);
		if (n) console.log(`[searches] ${n} ${kind} emails queued`);
	} catch (e) {
		console.error(`[searches] ${kind} run failed`, e);
	}
};
const searches = [
	cron.schedule("*/5 * * * *", searchRun("instant")),
	cron.schedule("0 7 * * *", searchRun("daily"), { timezone: "Africa/Kigali" }),
	cron.schedule("0 7 * * 1", searchRun("weekly"), { timezone: "Africa/Kigali" }),
];

// Sunday 03:00 Kigali time
const cleanup = cron.schedule(
	"0 3 * * 0",
	async () => {
		try {
			const n = await cleanUnusedPhotos();
			console.log(`[photos] removed ${n} unused uploads`);
		} catch (e) {
			console.error("[photos] clean-up failed", e);
		}
	},
	{ timezone: "Africa/Kigali" },
);

const server = serve({ fetch: app.fetch, port: env.PORT }, (info) => {
	console.log(`Imitungo Market API on http://localhost:${info.port}`);
});

/* Render sends SIGTERM before a deploy replaces this server: stop taking work, then close */
async function stop() {
	clearInterval(mailTimer);
	cleanup.stop();
	noReply.stop();
	for (const s of searches) s.stop();
	server.close();
	await pool.end().catch(() => {});
	process.exit(0);
}
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
