/* Put the sample homes (seed-homes.json, photos in apps/web/public/photos) in the LOCAL database,
   as live homes of one sample owner, so search and the map have something to show.
     pnpm db:seed
   Refuses to run in production, and refuses a database that is not on this computer. Running it
   twice changes nothing: every row has a fixed id. */
import "dotenv/config";
import { db, pool } from "@my-better-t-app/db";
import { homePhotos, homes, user } from "@my-better-t-app/db/schema";
import HOMES from "./seed-homes.json" with { type: "json" };

const url = process.env.DATABASE_URL ?? "";
if (process.env.NODE_ENV === "production" || !/@(localhost|127\.0\.0\.1|postgres)[:/]/.test(url)) {
	console.error("db:seed only runs on a local database (localhost). Nothing was changed.");
	process.exit(1);
}

const OWNER = "sample-owner";
const DEAL = { Buy: "sale", Rent: "rent" } as const;
const TYPE = { Houses: "house", Apartments: "apartment", Land: "land", Commercial: "commercial" } as const;

await db
	.insert(user)
	.values({
		id: OWNER,
		name: "Sample Owner",
		email: "owner@example.test",
		emailVerified: true,
		phone: "+250788000000",
	})
	.onConflictDoNothing();

for (const [i, h] of HOMES.entries()) {
	const id = `sample-${i + 1}`;
	const [sector = "", district = ""] = h.place.split(", ");
	const deal = h.deal as keyof typeof DEAL;
	const type = h.type as keyof typeof TYPE;
	await db
		.insert(homes)
		.values({
			id,
			ownerId: OWNER,
			title: h.title,
			deal: DEAL[deal],
			type: TYPE[type],
			district,
			sector,
			price: h.price,
			deposit: h.deposit,
			beds: h.beds,
			baths: h.baths,
			size: h.size,
			furnished: h.furnished,
			garden: h.garden,
			titleChecked: h.checked,
			description: h.description,
			status: "live",
			// the sample points are already the area, not a door
			lat: h.lat,
			lng: h.lng,
			publicLat: h.lat,
			publicLng: h.lng,
			liveAt: new Date(Date.now() - i * 864e5),
		})
		.onConflictDoNothing();
	await db
		.insert(homePhotos)
		.values(
			h.photos.map((name, position) => ({
				id: `${id}-${position}`,
				homeId: id,
				publicId: `local:${name}`,
				position,
				alt: position === 0 ? h.label : "",
			})),
		)
		.onConflictDoNothing();
}

console.log(`Seeded ${HOMES.length} sample homes.`);
await pool.end();
