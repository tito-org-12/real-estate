/* The shapes of a home that leave the server. The public shape lists its fields one by one:
   the parcel number, the exact point and the owner's email and phone are never in it. */
import { agents, homePhotos, homes, user } from "@my-better-t-app/db/schema";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { Tx } from "@my-better-t-app/db";

export const publicColumns = {
	id: homes.id,
	title: homes.title,
	deal: homes.deal,
	type: homes.type,
	district: homes.district,
	sector: homes.sector,
	price: homes.price,
	wasPrice: homes.wasPrice,
	priceOnRequest: homes.priceOnRequest,
	deposit: homes.deposit,
	beds: homes.beds,
	baths: homes.baths,
	size: homes.size,
	furnished: homes.furnished,
	garden: homes.garden,
	description: homes.description,
	status: homes.status,
	createdAt: homes.createdAt,
	titleChecked: homes.titleChecked,
	lat: homes.publicLat,
	lng: homes.publicLng,
	liveAt: homes.liveAt,
	/** shows first in search, with a "Promoted" mark */
	promoted: sql<boolean>`coalesce(${homes.promotedUntil} > now(), false)`,
	ownerId: homes.ownerId,
	ownerName: user.name,
	/** set when an approved agent listed it: the page shows the agent as the contact */
	agentName: agents.name,
	agentSlug: agents.slug,
} as const;

/** select homes in the public shape: the owner's name, and the agent if an approved one listed it */
export const publicHomes = (db: Tx) =>
	db
		.select(publicColumns)
		.from(homes)
		.innerJoin(user, eq(user.id, homes.ownerId))
		.leftJoin(agents, and(eq(agents.userId, homes.agentId), eq(agents.status, "approved")));

export type Photo = { publicId: string; alt: string };

/** the photos of these homes, in order */
export async function photosOf(tx: Tx, ids: string[]) {
	const out = new Map<string, Photo[]>();
	if (!ids.length) return out;
	const rows = await tx
		.select({
			homeId: homePhotos.homeId,
			publicId: homePhotos.publicId,
			alt: homePhotos.alt,
		})
		.from(homePhotos)
		.where(inArray(homePhotos.homeId, ids))
		.orderBy(asc(homePhotos.homeId), asc(homePhotos.position));
	for (const r of rows) {
		const list = out.get(r.homeId) ?? [];
		list.push({ publicId: r.publicId, alt: r.alt });
		out.set(r.homeId, list);
	}
	return out;
}

/** add photos to rows that have an id */
export async function withPhotos<T extends { id: string }>(tx: Tx, rows: T[]) {
	const photos = await photosOf(
		tx,
		rows.map((r) => r.id),
	);
	return rows.map((r) => ({ ...r, photos: photos.get(r.id) ?? [] }));
}
