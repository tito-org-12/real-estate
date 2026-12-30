/* Guides: the website reads published ones; editors write them in Admin. A cover is uploaded to its
   own Cloudinary folder (imitungo/guides), which the weekly photo clean-up does not touch. */
import { guides } from "@my-better-t-app/db/schema";
import { ORPCError } from "@orpc/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { publicProcedure, staffProcedure } from "../index";
import { cannot, notFound } from "../lib/errors";
import { limit } from "../lib/limit";
import { log } from "../lib/log";
import { cloudinarySignature, UPLOAD } from "./photos";

export const GUIDE_FOLDER = "imitungo/guides";
const id = z.string().max(64);
const editor = staffProcedure("content");

const shown = {
	id: guides.id,
	slug: guides.slug,
	title: guides.title,
	cat: guides.cat,
	excerpt: guides.excerpt,
	cover: guides.cover,
	to: guides.to,
	cta: guides.cta,
	parts: guides.parts,
	authorName: guides.authorName,
	publishedAt: guides.publishedAt,
};

export const guidesRouter = {
	/** published guides, newest first */
	list: publicProcedure.handler(({ context: { db } }) =>
		db.select(shown).from(guides).where(eq(guides.status, "published")).orderBy(desc(guides.publishedAt)).limit(200),
	),
	get: publicProcedure.input(z.object({ slug: z.string().max(120) })).handler(async ({ context: { db }, input }) => {
		const [g] = await db
			.select(shown)
			.from(guides)
			.where(and(eq(guides.slug, input.slug), eq(guides.status, "published")));
		if (!g) throw notFound("This guide");
		return g;
	}),
};

const slugOf = (t: string) =>
	t
		.toLowerCase()
		.normalize("NFKD")
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "")
		.slice(0, 80) || "guide";

const fields = z.object({
	title: z.string().trim().min(3).max(140),
	cat: z.enum(["buying", "selling", "renting"]),
	excerpt: z.string().trim().max(300).default(""),
	cover: z.string().trim().max(300).default(""),
	to: z.enum(["search-buy", "search-rent", "list-your-home"]).default("search-buy"),
	cta: z.string().trim().min(2).max(40).default("Search homes"),
	parts: z
		.array(z.object({ h: z.string().trim().max(140), t: z.string().trim().max(5000) }))
		.max(30)
		.default([]),
});

export const staffGuidesRouter = {
	/** drafts and published, newest change first */
	list: editor.handler(({ context: { db } }) =>
		db
			.select({ ...shown, status: guides.status, updatedAt: guides.updatedAt })
			.from(guides)
			.orderBy(desc(guides.updatedAt))
			.limit(500),
	),

	/** a new draft (no id), or changes to a guide; a published guide stays published */
	save: editor.input(fields.extend({ id: id.optional() })).handler(({ context: { db, me }, input }) =>
		db.transaction(async (tx) => {
			const { id: gid, ...f } = input;
			// a cover is a photo from the site's own files or from the guides folder, nothing else
			if (f.cover && f.cover.includes("/") && !f.cover.startsWith(`${GUIDE_FOLDER}/`))
				throw cannot("Upload the cover again.");
			if (gid) {
				const [g] = await tx
					.update(guides)
					.set(f)
					.where(eq(guides.id, gid))
					.returning({ id: guides.id, slug: guides.slug, status: guides.status });
				if (!g) throw notFound("This guide");
				await log(tx, { actorId: me.id, action: "guide.saved", subjectId: g.id, text: `${f.title} was changed` });
				return g;
			}
			// a free address: the title, then the title with a number. Two editors saving the same
			// title at the same moment: the second is refused by the unique slug and saves again
			const base = slugOf(f.title);
			for (let n = 1; n < 50; n++) {
				const slug = n === 1 ? base : `${base}-${n}`;
				const taken = await tx.query.guides.findFirst({ where: eq(guides.slug, slug), columns: { id: true } });
				if (taken) continue;
				const [g] = await tx
					.insert(guides)
					.values({ ...f, slug, authorId: me.id, authorName: me.name })
					.returning({ id: guides.id, slug: guides.slug, status: guides.status });
				if (!g) break;
				await log(tx, { actorId: me.id, action: "guide.created", subjectId: g.id, text: `${f.title} was written` });
				return g;
			}
			throw cannot("Give the guide another title.");
		}),
	),

	setPublished: editor.input(z.object({ id, published: z.boolean() })).handler(({ context: { db, me }, input }) =>
		db.transaction(async (tx) => {
			const [g] = await tx.select().from(guides).where(eq(guides.id, input.id)).for("update");
			if (!g) throw notFound("This guide");
			if (input.published && (!g.parts.length || !g.cover))
				throw cannot("Add a cover and at least one part before you publish.");
			await tx
				.update(guides)
				.set({
					status: input.published ? "published" : "draft",
					// the first publish dates the guide; publishing again keeps that date
					publishedAt: input.published ? (g.publishedAt ?? new Date()) : g.publishedAt,
				})
				.where(eq(guides.id, g.id));
			await log(tx, {
				actorId: me.id,
				action: input.published ? "guide.published" : "guide.unpublished",
				subjectId: g.id,
				text: `${g.title} was ${input.published ? "published" : "taken off the website"}`,
			});
			return { ok: true };
		}),
	),

	remove: editor.input(z.object({ id })).handler(async ({ context: { db, me }, input }) => {
		const [g] = await db.delete(guides).where(eq(guides.id, input.id)).returning({ title: guides.title });
		if (g) await log(db, { actorId: me.id, action: "guide.deleted", subjectId: input.id, text: `${g.title} was deleted` });
		return { ok: true };
	}),

	/** a signed upload into the guides folder */
	signCover: editor.handler(({ context: { me } }) => {
		limit(`sign-cover:${me.id}`, 30, 60 * 60);
		const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
		const apiKey = process.env.CLOUDINARY_API_KEY;
		const secret = process.env.CLOUDINARY_API_SECRET;
		if (!cloudName || !apiKey || !secret)
			throw new ORPCError("SERVICE_UNAVAILABLE", { message: "Photo uploads are not set up yet." });
		const params = {
			allowed_formats: UPLOAD.formats,
			folder: GUIDE_FOLDER,
			timestamp: Math.floor(Date.now() / 1000),
			transformation: UPLOAD.transformation,
		};
		return {
			url: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
			apiKey,
			...params,
			signature: cloudinarySignature(params, secret),
			maxBytes: UPLOAD.maxBytes,
		};
	}),
};
