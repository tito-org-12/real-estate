/* Agents. Anyone can see approved agents and their live homes. A signed-in person applies with their
   national ID; staff check it in Admin (staff.agents). The ID number and photo never leave for the public. */
import type { Tx } from "@my-better-t-app/db";
import { agencies, agencyMembers, agents, homes } from "@my-better-t-app/db/schema";
import { and, count, desc, eq, ilike, or, sql } from "drizzle-orm";
import { ORPCError } from "@orpc/server";
import { z } from "zod";
import { publicHomes, withPhotos } from "../homes/dto";
import { protectedProcedure, publicProcedure } from "../index";
import { cannot, isUnique, likeText, notFound } from "../lib/errors";
import { limit } from "../lib/limit";
import { log } from "../lib/log";
import { getSettings } from "../lib/settings";
import { cloudinarySignature } from "./photos";

const spec = z.enum(["house", "apartment", "land", "commercial", "all"]);
export const MARKETS = ["Kigali", "Musanze", "Rubavu", "Nationwide"] as const;
const phone = z
	.string()
	.trim()
	.min(9)
	.max(30)
	.regex(/^[0-9+ ()-]+$/, "A phone number has only numbers, spaces and +.");
const short = (n: number) => z.string().trim().max(n);

/** where the ID photo of this person must be */
export const idFolder = (userId: string) => `imitungo/ids/${userId}`;

/** the fields the public sees; never the ID number or photo */
const publicAgent = {
	userId: agents.userId,
	slug: agents.slug,
	name: agents.name,
	phone: agents.phone,
	market: agents.market,
	spec: agents.spec,
	years: agents.years,
	areas: agents.areas,
	langs: agents.langs,
	about: agents.about,
	/** the agency they are an active member of, or the one named in the application */
	agency: sql<string>`coalesce(${agencies.name}, ${agents.agencyName})`,
	since: agents.approvedAt,
};

/** agents joined with their agency, if they are an active member of one */
const withAgency = (db: Tx) =>
	db
		.select(publicAgent)
		.from(agents)
		.leftJoin(
			agencyMembers,
			and(eq(agencyMembers.userId, agents.userId), eq(agencyMembers.status, "active")),
		)
		.leftJoin(agencies, eq(agencies.id, agencyMembers.agencyId));

/** "Aline Kayitesi" → "aline-kayitesi"; a number is added when the name is taken */
const slugOf = (name: string) =>
	name
		.normalize("NFKD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "")
		.slice(0, 60) || "agent";

export const agentsRouter = {
	/** approved agents, newest first. TODO: page on the server once there are more than 200 */
	list: publicProcedure
		.input(
			z
				.object({
					text: short(80).default(""),
					spec: spec.optional(),
					market: z.enum(MARKETS).optional(),
				})
				.default({ text: "" }),
		)
		.handler(({ context: { db }, input }) =>
			withAgency(db)
				.where(
					and(
						eq(agents.status, "approved"),
						input.spec ? or(eq(agents.spec, input.spec), eq(agents.spec, "all")) : undefined,
						input.market
							? or(eq(agents.market, input.market), eq(agents.market, "Nationwide"))
							: undefined,
						input.text
							? or(
									ilike(agents.name, likeText(input.text)),
									ilike(agents.areas, likeText(input.text)),
									ilike(agents.agencyName, likeText(input.text)),
									ilike(agencies.name, likeText(input.text)),
								)
							: undefined,
					),
				)
				.orderBy(desc(agents.approvedAt))
				.limit(200),
		),

	/** one approved agent and their live homes */
	get: publicProcedure
		.input(z.object({ slug: short(80) }))
		.handler(async ({ context: { db }, input }) => {
			const [a] = await withAgency(db).where(
				and(eq(agents.slug, input.slug), eq(agents.status, "approved")),
			);
			if (!a) throw notFound("This agent");
			const rows = await publicHomes(db)
				.where(and(eq(homes.agentId, a.userId), eq(homes.status, "live")))
				.orderBy(desc(homes.liveAt))
				.limit(48);
			return { agent: a, homes: await withPhotos(db, rows) };
		}),

	/** my application or profile, with my agency if I am in one; null if I never applied */
	mine: protectedProcedure.handler(async ({ context: { db, me } }) => {
		const a = await db.query.agents.findFirst({ where: eq(agents.userId, me.id) });
		if (!a) return null;
		const { nationalId, idPhotoId, approvedBy: _by, ...rest } = a;
		const [{ n } = { n: 0 }] = await db
			.select({ n: count() })
			.from(homes)
			.where(and(eq(homes.agentId, me.id), eq(homes.status, "live")));
		return {
			...rest,
			/** only the last 4 digits come back */
			nationalIdEnd: nationalId ? nationalId.slice(-4) : "",
			hasIdPhoto: !!idPhotoId,
			liveHomes: n,
		};
	}),

	/** send the application, or send it again while it waits; an approved agent uses update */
	apply: protectedProcedure
		.input(
			z.object({
				name: short(80).min(2),
				phone,
				market: z.enum(MARKETS),
				agencyName: short(120).min(2),
				spec: spec.default("all"),
				years: z.number().int().min(0).max(70).default(0),
				/** asked while Admin settings say needId; empty otherwise */
				nationalId: z
					.string()
					.transform((v) => v.replace(/\D/g, ""))
					.pipe(z.string().length(16, "A national ID has 16 digits.").or(z.literal("")))
					.default(""),
				idPhotoId: short(300).nullable().default(null),
			}),
		)
		.handler(async ({ context: { db, me }, input }) => {
			limit(`apply:${me.id}`, 10, 60 * 60);
			if (input.idPhotoId && !input.idPhotoId.startsWith(`${idFolder(me.id)}/`))
				throw cannot("Upload the ID photo again.");
			if ((await getSettings(db)).needId && !input.nationalId)
				throw cannot("Give your national ID number. It has 16 digits.");
			return db.transaction(async (tx) => {
				const [had] = await tx.select().from(agents).where(eq(agents.userId, me.id)).for("update");
				if (had && had.status !== "applied")
					throw cannot(
						had.status === "approved"
							? "You are already an approved agent."
							: "Your agent account is paused. Write to hello@imitungomarket.com.",
					);
				const fields = {
					...input,
					// an empty ID keeps the one given before (a second application while needId is off)
					nationalId: input.nationalId || had?.nationalId || null,
					idPhotoId: input.idPhotoId ?? had?.idPhotoId ?? null,
				};
				if (had) {
					await tx.update(agents).set(fields).where(eq(agents.userId, me.id));
				} else {
					// a free address for the profile: the name, then the name with a number
					const base = slugOf(input.name);
					const taken = await tx
						.select({ slug: agents.slug })
						.from(agents)
						.where(or(eq(agents.slug, base), ilike(agents.slug, `${base}-%`)));
					let slug = base;
					for (let i = 2; taken.some((t) => t.slug === slug); i++) slug = `${base}-${i}`;
					try {
						await tx.insert(agents).values({ userId: me.id, slug, ...fields });
					} catch (e) {
						// two people with the same name applied at the same moment
						if (isUnique(e)) throw cannot("Please send the application again.");
						throw e;
					}
				}
				await log(tx, {
					actorId: me.id,
					action: had ? "agent.updated_application" : "agent.applied",
					subjectId: me.id,
					text: `${input.name} applied as an agent`,
				});
				return { status: "applied" as const };
			});
		}),

	/** the profile an agent can change at any time; the ID and name are only changed through staff */
	update: protectedProcedure
		.input(
			z.object({
				phone: phone.optional(),
				market: z.enum(MARKETS).optional(),
				spec: spec.optional(),
				years: z.number().int().min(0).max(70).optional(),
				areas: short(300).optional(),
				langs: short(120).optional(),
				about: short(2000).optional(),
			}),
		)
		.handler(async ({ context: { db, me }, input }) => {
			const [done] = await db
				.update(agents)
				.set(input)
				.where(eq(agents.userId, me.id))
				.returning({ id: agents.userId });
			if (!done) throw notFound("Your agent profile");
			return { ok: true };
		}),

	/** a signature to upload the ID photo as a private file: no public address, staff open it signed */
	signId: protectedProcedure.handler(({ context: { me } }) => {
		limit(`sign-id:${me.id}`, 10, 60 * 60);
		const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
		const apiKey = process.env.CLOUDINARY_API_KEY;
		const secret = process.env.CLOUDINARY_API_SECRET;
		if (!cloudName || !apiKey || !secret)
			throw new ORPCError("SERVICE_UNAVAILABLE", { message: "Uploads are not set up yet." });
		const params = {
			allowed_formats: "jpg,jpeg,png,webp,heic,pdf",
			folder: idFolder(me.id),
			timestamp: Math.floor(Date.now() / 1000),
			type: "private",
		};
		return {
			url: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
			apiKey,
			...params,
			signature: cloudinarySignature(params, secret),
			maxBytes: 8 * 1024 * 1024,
		};
	}),
};

/** a link to a private ID photo that works for 10 minutes (Cloudinary's signed private download) */
export function idPhotoLink(publicId: string) {
	const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
	const apiKey = process.env.CLOUDINARY_API_KEY;
	const secret = process.env.CLOUDINARY_API_SECRET;
	if (!cloudName || !apiKey || !secret) throw cannot("Uploads are not set up yet.");
	const now = Math.floor(Date.now() / 1000);
	const params = {
		expires_at: now + 600,
		format: "jpg",
		public_id: publicId,
		timestamp: now,
		type: "private",
	};
	const q = new URLSearchParams({
		...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])),
		api_key: apiKey,
		signature: cloudinarySignature(params, secret),
	});
	return `https://api.cloudinary.com/v1_1/${cloudName}/image/download?${q}`;
}

/** is this person an approved agent (used when they list a home) */
export async function approvedAgent(tx: Tx, userId: string) {
	const a = await tx.query.agents.findFirst({
		where: and(eq(agents.userId, userId), eq(agents.status, "approved")),
		columns: { userId: true },
	});
	return !!a;
}

