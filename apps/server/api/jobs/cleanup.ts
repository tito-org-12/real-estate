/* Once a week: delete uploads that no home uses. They come from forms that were never sent, and
   from photos removed in an edit. An upload younger than 2 days is kept: its form may still be open. */
import { db } from "@my-better-t-app/db";
import { homeChanges, homePhotos } from "@my-better-t-app/db/schema";
import { eq, inArray } from "drizzle-orm";
import cloudinary from "../lib/cloudinary";

const PREFIX = "imitungo/homes/";
const KEEP_MS = 2 * 864e5;

type Resource = { public_id: string; created_at: string };

export async function cleanUnusedPhotos() {
	if (!process.env.CLOUDINARY_API_SECRET) return 0;
	// the ids waiting in open edits count as used
	const open = await db
		.select({ data: homeChanges.data })
		.from(homeChanges)
		.where(eq(homeChanges.state, "open"));
	const waiting = new Set(
		open.flatMap((c) => {
			const photos = (c.data as { photos?: { publicId?: unknown }[] }).photos ?? [];
			return photos.map((p) => String(p.publicId));
		}),
	);

	let cursor: string | undefined;
	let removed = 0;
	do {
		const page = (await cloudinary.api.resources({
			type: "upload",
			prefix: PREFIX,
			max_results: 500,
			next_cursor: cursor,
		})) as { resources: Resource[]; next_cursor?: string };
		cursor = page.next_cursor;
		const old = page.resources.filter(
			(r) => Date.now() - new Date(r.created_at).getTime() > KEEP_MS && !waiting.has(r.public_id),
		);
		if (!old.length) continue;
		const used = await db
			.select({ publicId: homePhotos.publicId })
			.from(homePhotos)
			.where(inArray(homePhotos.publicId, old.map((r) => r.public_id)));
		const keep = new Set(used.map((u) => u.publicId));
		const unused = old.map((r) => r.public_id).filter((id) => !keep.has(id));
		// Cloudinary deletes at most 100 in one call
		for (let i = 0; i < unused.length; i += 100) {
			await cloudinary.api.delete_resources(unused.slice(i, i + 100));
			removed += Math.min(100, unused.length - i);
		}
	} while (cursor);
	return removed;
}
