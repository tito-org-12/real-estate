import type { RouterClient } from "@orpc/server";
import { sql } from "drizzle-orm";
import { publicProcedure } from "../index";
import { agencyRouter } from "./agency";
import { agentsRouter } from "./agents";
import { enquiriesRouter } from "./enquiries";
import { homesRouter } from "./homes";
import { siteRouter, twoStepRouter } from "./admin";
import { notificationsRouter, searchesRouter } from "./alerts";
import { guidesRouter } from "./guides";
import { planRouter } from "./plan";
import { valueRouter } from "./value";
import { reportsRouter } from "./reports";
import { meRouter } from "./me";
import { myHomesRouter } from "./my-homes";
import { ownerRequestsRouter } from "./owner-requests";
import { photosRouter } from "./photos";
import { savedRouter } from "./saved";
import { staffRouter } from "./staff";
import { talkRouter } from "./talk";
import { visitsRouter } from "./visits";

export const appRouter = {
	health: publicProcedure.handler(async ({ context: { db } }) => {
		await db.execute(sql`select 1`);
		return "OK";
	}),
	me: meRouter,
	homes: homesRouter,
	myHomes: myHomesRouter,
	photos: photosRouter,
	saved: savedRouter,
	enquiries: enquiriesRouter,
	talk: talkRouter,
	visits: visitsRouter,
	staff: staffRouter,
	agents: agentsRouter,
	agency: agencyRouter,
	ownerRequests: ownerRequestsRouter,
	searches: searchesRouter,
	notifications: notificationsRouter,
	reports: reportsRouter,
	site: siteRouter,
	guides: guidesRouter,
	plan: planRouter,
	value: valueRouter,
	twoStep: twoStepRouter,
};

export type AppRouter = typeof appRouter;
export type AppRouterClient = RouterClient<typeof appRouter>;
