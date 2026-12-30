/* Saved homes (the heart). */
import { savedHomes } from "@my-better-t-app/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { protectedProcedure } from "../index";
import { limit } from "../lib/limit";

const homeId = z.string().max(64);

export const savedRouter = {
	/** the ids, newest first; the homes themselves come from homes.byIds */
	ids: protectedProcedure.handler(async ({ context: { db, me } }) => {
		const rows = await db
			.select({ homeId: savedHomes.homeId })
			.from(savedHomes)
			.where(eq(savedHomes.userId, me.id))
			.orderBy(desc(savedHomes.createdAt))
			.limit(500);
		return rows.map((r) => r.homeId);
	}),

	add: protectedProcedure
		.input(z.object({ homeId }))
		.handler(async ({ context: { db, me }, input }) => {
			limit(`save-home:${me.id}`, 120, 60 * 60);
			// a home that does not exist fails on its foreign key; the browser then just shows it unsaved
			await db
				.insert(savedHomes)
				.values({ userId: me.id, homeId: input.homeId })
				.onConflictDoNothing();
			return { saved: true };
		}),

	remove: protectedProcedure
		.input(z.object({ homeId }))
		.handler(async ({ context: { db, me }, input }) => {
			await db
				.delete(savedHomes)
				.where(and(eq(savedHomes.userId, me.id), eq(savedHomes.homeId, input.homeId)));
			return { saved: false };
		}),
};
