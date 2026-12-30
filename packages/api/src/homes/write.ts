/* Writing homes: shared by the owner's calls (my-homes) and the staff's (staff). */
import type { Tx } from "@my-better-t-app/db";
import { homePhotos, homes } from "@my-better-t-app/db/schema";
import { eq } from "drizzle-orm";
import { cannot, changed, notFound } from "../lib/errors";
import { inRwanda } from "../lib/geo";
import { log, takeUndo } from "../lib/log";
import type { HomeFields } from "./input";

/** where a person's uploads go in Cloudinary (photos.sign signs uploads into this folder only) */
export const uploadFolder = (userId: string) => `imitungo/homes/${userId}`;

export type HomeRow = typeof homes.$inferSelect;

/** read a home and lock it until the transaction ends, so two people cannot change it at once */
export async function lockHome(tx: Tx, id: string): Promise<HomeRow> {
	const [home] = await tx
		.select()
		.from(homes)
		.where(eq(homes.id, id))
		.for("update");
	if (!home) throw notFound();
	return home;
}

/** the version the person saw must be the one in the database */
export function sameVersion(home: HomeRow, version: number) {
	if (home.version !== version) throw changed();
}

/** photos must be this person's own uploads, each once */
export function checkPhotos(userId: string, photos: HomeFields["photos"]) {
	const folder = `${uploadFolder(userId)}/`;
	const sample =
		process.env.NODE_ENV !== "production" ? (p: string) => p.startsWith("local:") : () => false;
	const seen = new Set<string>();
	for (const p of photos) {
		if (!p.publicId.startsWith(folder) && !sample(p.publicId))
			throw cannot("One of the photos was not uploaded by you. Upload it again.");
		if (seen.has(p.publicId)) throw cannot("The same photo is there twice.");
		seen.add(p.publicId);
	}
}

export function checkPoint(lat: number, lng: number) {
	if (!inRwanda(lat, lng))
		throw cannot("The pin is outside Rwanda. Move it to where the home is.");
}

/** the columns of homes the form sets (everything but the photos) */
export function rowOf(f: HomeFields) {
	return {
		title: f.title,
		deal: f.deal,
		type: f.type,
		district: f.district,
		sector: f.sector,
		price: f.price,
		priceOnRequest: f.priceOnRequest,
		deposit: f.deal === "rent" ? f.deposit : null,
		beds: f.beds,
		baths: f.baths,
		size: f.size,
		furnished: f.furnished,
		garden: f.garden,
		upi: f.upi || null,
		description: f.description,
	};
}

export async function replacePhotos(
	tx: Tx,
	homeId: string,
	photos: HomeFields["photos"],
) {
	await tx.delete(homePhotos).where(eq(homePhotos.homeId, homeId));
	if (photos.length)
		await tx.insert(homePhotos).values(
			photos.map((p, position) => ({
				homeId,
				publicId: p.publicId,
				alt: p.alt,
				position,
			})),
		);
}

/** fields Undo may put back on a home; _v is the version the change made */
type HomePrev = {
	_v: number;
	status?: HomeRow["status"];
	reason?: string | null;
	titleChecked?: boolean;
	liveAt?: string | null;
};

/** what to remember before a change, for Undo */
export function prevOf(
	home: HomeRow,
	keys: ("status" | "reason" | "titleChecked" | "liveAt")[],
): HomePrev {
	const prev: HomePrev = { _v: home.version + 1 };
	for (const k of keys) {
		if (k === "liveAt") prev.liveAt = home.liveAt?.toISOString() ?? null;
		else if (k === "status") prev.status = home.status;
		else if (k === "reason") prev.reason = home.reason;
		else prev.titleChecked = home.titleChecked;
	}
	return prev;
}

/** put back the last change this person made to this home, if nothing else changed it since */
export async function undoHome(tx: Tx, actorId: string, id: string) {
	const home = await lockHome(tx, id);
	const prev = (await takeUndo(tx, actorId, id)) as HomePrev | null;
	if (!prev) throw cannot("There is nothing to undo.");
	if (prev._v !== home.version) throw changed();
	const set: Partial<HomeRow> = { version: home.version + 1 };
	if (prev.status !== undefined) set.status = prev.status;
	if (prev.reason !== undefined) set.reason = prev.reason;
	if (prev.titleChecked !== undefined) set.titleChecked = prev.titleChecked;
	if (prev.liveAt !== undefined)
		set.liveAt = prev.liveAt ? new Date(prev.liveAt) : null;
	await tx.update(homes).set(set).where(eq(homes.id, id));
	await log(tx, {
		actorId,
		action: "home.undo",
		subjectId: id,
		text: `Undid the last change to ${home.title}`,
	});
	return { id, version: home.version + 1, status: set.status ?? home.status };
}
