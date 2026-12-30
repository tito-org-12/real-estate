/* Photo uploads go from the browser straight to Cloudinary; the server only signs them. A signature
   lets one person upload into their own folder, for 1 hour (Cloudinary's limit for a timestamp).
   The incoming transformation makes Cloudinary keep a resized copy instead of the file sent, which
   also drops the hidden data phones put in photos, such as where the photo was taken. */
import { createHash } from "node:crypto";
import { ORPCError } from "@orpc/server";
import { uploadFolder } from "../homes/write";
import { protectedProcedure } from "../index";
import { limit } from "../lib/limit";

export const UPLOAD = {
	formats: "jpg,jpeg,png,webp,heic",
	transformation: "c_limit,w_2400,h_2400",
	/** checked by the browser before upload; Cloudinary's own plan limit applies too */
	maxBytes: 8 * 1024 * 1024,
};

/** Cloudinary's signature: the parameters sorted by name, joined with &, then the secret, then SHA-1 */
export function cloudinarySignature(
	params: Record<string, string | number>,
	secret: string,
) {
	const text = Object.keys(params)
		.sort()
		.map((k) => `${k}=${params[k]}`)
		.join("&");
	return createHash("sha1").update(text + secret).digest("hex");
}

export const photosRouter = {
	sign: protectedProcedure.handler(({ context: { me } }) => {
		limit(`sign:${me.id}`, 60, 60 * 60);
		const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
		const apiKey = process.env.CLOUDINARY_API_KEY;
		const secret = process.env.CLOUDINARY_API_SECRET;
		if (!cloudName || !apiKey || !secret)
			throw new ORPCError("SERVICE_UNAVAILABLE", {
				message: "Photo uploads are not set up yet.",
			});
		const params = {
			allowed_formats: UPLOAD.formats,
			folder: uploadFolder(me.id),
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
