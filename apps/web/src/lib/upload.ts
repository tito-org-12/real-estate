/* Upload one photo from the browser straight to Cloudinary, with a signature from the API
   (packages/api/src/routers/photos.ts). Returns the public id to send with the home's form. */
import { client } from "@/utils/orpc";

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

export async function uploadPhoto(file: File): Promise<string> {
	if (!TYPES.includes(file.type) && !/\.(heic|heif)$/i.test(file.name))
		throw new Error("Use a JPG, PNG, WebP or HEIC photo.");
	const s = await client.photos.sign();
	if (file.size > s.maxBytes) throw new Error("Each photo can be at most 8 MB.");
	const form = new FormData();
	form.append("file", file);
	form.append("api_key", s.apiKey);
	form.append("timestamp", String(s.timestamp));
	form.append("folder", s.folder);
	form.append("allowed_formats", s.allowed_formats);
	form.append("transformation", s.transformation);
	form.append("signature", s.signature);
	const res = await fetch(s.url, { method: "POST", body: form });
	const body = (await res.json().catch(() => null)) as { public_id?: string } | null;
	if (!res.ok || !body?.public_id) throw new Error("The photo did not upload. Try again.");
	return body.public_id;
}

/** a guide's cover, into the guides folder (Admin guides) */
export async function uploadGuideCover(file: File): Promise<string> {
	if (!TYPES.includes(file.type) && !/\.(heic|heif)$/i.test(file.name))
		throw new Error("Use a JPG, PNG, WebP or HEIC photo.");
	const s = await client.staff.guides.signCover();
	if (file.size > s.maxBytes) throw new Error("The photo can be at most 8 MB.");
	const form = new FormData();
	form.append("file", file);
	form.append("api_key", s.apiKey);
	form.append("timestamp", String(s.timestamp));
	form.append("folder", s.folder);
	form.append("allowed_formats", s.allowed_formats);
	form.append("transformation", s.transformation);
	form.append("signature", s.signature);
	const res = await fetch(s.url, { method: "POST", body: form });
	const body = (await res.json().catch(() => null)) as { public_id?: string } | null;
	if (!res.ok || !body?.public_id) throw new Error("The photo did not upload. Try again.");
	return body.public_id;
}

/** the national ID photo, as a private file: it has no public address, and only staff open it */
export async function uploadIdPhoto(file: File): Promise<string> {
	if (!TYPES.includes(file.type) && file.type !== "application/pdf" && !/\.(heic|heif)$/i.test(file.name))
		throw new Error("Use a photo (JPG, PNG, WebP, HEIC) or a PDF.");
	const s = await client.agents.signId();
	if (file.size > s.maxBytes) throw new Error("The file can be at most 8 MB.");
	const form = new FormData();
	form.append("file", file);
	form.append("api_key", s.apiKey);
	form.append("timestamp", String(s.timestamp));
	form.append("folder", s.folder);
	form.append("allowed_formats", s.allowed_formats);
	form.append("type", s.type);
	form.append("signature", s.signature);
	const res = await fetch(s.url, { method: "POST", body: form });
	const body = (await res.json().catch(() => null)) as { public_id?: string } | null;
	if (!res.ok || !body?.public_id) throw new Error("The file did not upload. Try again.");
	return body.public_id;
}
