/* What the "List your home" form may send. Limits here are the real ones; the form only repeats them. */
import { z } from "zod";

export const MAX_PHOTOS = 20;
/** the most a home can cost: Rwf 1,000 billion. Stops typing mistakes, not real homes */
const MAX_PRICE = 1_000_000_000_000;

const rwf = z.number().int().min(0).max(MAX_PRICE);

export const photoInput = z.object({
	/** Cloudinary public id, from the signed upload; "local:<name>" only in sample data */
	publicId: z.string().min(1).max(300),
	alt: z.string().max(200).default(""),
});

export const homeFields = z
	.object({
		title: z.string().trim().min(3).max(120),
		deal: z.enum(["sale", "rent"]),
		type: z.enum(["house", "apartment", "land", "commercial"]),
		district: z.string().trim().min(2).max(60),
		sector: z.string().trim().min(2).max(60),
		price: rwf,
		priceOnRequest: z.boolean().default(false),
		deposit: rwf.nullable().default(null),
		beds: z.number().int().min(0).max(50).default(0),
		baths: z.number().int().min(0).max(50).default(0),
		size: z.number().int().min(0).max(10_000_000).default(0),
		furnished: z.boolean().default(false),
		garden: z.boolean().default(false),
		/** the land parcel number, e.g. 1/02/05/01/1234 */
		upi: z
			.string()
			.trim()
			.max(40)
			.regex(/^[0-9/ -]*$/, "A UPI has only numbers and slashes.")
			.nullable()
			.default(null),
		description: z.string().trim().max(5000).default(""),
		lat: z.number().min(-90).max(90),
		lng: z.number().min(-180).max(180),
		photos: z.array(photoInput).min(1).max(MAX_PHOTOS),
	})
	.refine((h) => h.priceOnRequest || h.price > 0, {
		message: "Give a price, or choose 'Price on request'.",
		path: ["price"],
	});

export type HomeFields = z.infer<typeof homeFields>;
