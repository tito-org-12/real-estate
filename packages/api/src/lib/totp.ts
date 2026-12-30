/* Codes from an authenticator app (RFC 6238: 6 digits, 30 seconds, SHA-1, as every app expects).
   The secret is kept encrypted (AES-256-GCM, key from BETTER_AUTH_SECRET). */
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const STEP = 30;

export function base32(buf: Buffer) {
	let bits = 0;
	let value = 0;
	let out = "";
	for (const b of buf) {
		value = (value << 8) | b;
		bits += 8;
		while (bits >= 5) {
			out += B32[(value >>> (bits - 5)) & 31];
			bits -= 5;
		}
	}
	if (bits > 0) out += B32[(value << (5 - bits)) & 31];
	return out;
}

function unbase32(s: string) {
	let bits = 0;
	let value = 0;
	const out: number[] = [];
	for (const c of s.replace(/=+$/, "").toUpperCase()) {
		const i = B32.indexOf(c);
		if (i < 0) continue;
		value = (value << 5) | i;
		bits += 5;
		if (bits >= 8) {
			out.push((value >>> (bits - 8)) & 255);
			bits -= 8;
		}
	}
	return Buffer.from(out);
}

export const newSecret = () => base32(randomBytes(20));

export const stepNow = () => Math.floor(Date.now() / 1000 / STEP);

function codeAt(secret: string, step: number) {
	const msg = Buffer.alloc(8);
	msg.writeBigUInt64BE(BigInt(step));
	const h = createHmac("sha1", unbase32(secret)).update(msg).digest();
	const off = (h[h.length - 1] ?? 0) & 15;
	const n = (h.readUInt32BE(off) & 0x7fffffff) % 1_000_000;
	return String(n).padStart(6, "0");
}

/** the step the code belongs to (now, or 30 seconds either side for a slow clock), or null */
export function checkCode(secret: string, code: string, after: number) {
	const c = code.replace(/\s/g, "");
	if (!/^\d{6}$/.test(c)) return null;
	const now = stepNow();
	for (const s of [now, now - 1, now + 1]) {
		// a code works once: an older or the same step is refused
		if (s <= after) continue;
		const want = Buffer.from(codeAt(secret, s));
		if (timingSafeEqual(want, Buffer.from(c))) return s;
	}
	return null;
}

/** the address an authenticator app reads (typed, or from a QR code) */
export const otpauth = (secret: string, email: string) =>
	`otpauth://totp/${encodeURIComponent(`Imitungo Market:${email}`)}?secret=${secret}&issuer=${encodeURIComponent("Imitungo Market")}&digits=6&period=${STEP}`;

const key = () => {
	const s = process.env.BETTER_AUTH_SECRET;
	if (!s) throw new Error("BETTER_AUTH_SECRET is not set");
	return createHash("sha256").update(`two-step:${s}`).digest();
};

export function seal(secret: string) {
	const iv = randomBytes(12);
	const c = createCipheriv("aes-256-gcm", key(), iv);
	const body = Buffer.concat([c.update(secret, "utf8"), c.final()]);
	return [iv, c.getAuthTag(), body].map((b) => b.toString("base64url")).join(".");
}

export function unseal(sealed: string) {
	const [iv, tag, body] = sealed.split(".").map((p) => Buffer.from(p, "base64url"));
	if (!iv || !tag || !body) throw new Error("bad two-step secret");
	const d = createDecipheriv("aes-256-gcm", key(), iv);
	d.setAuthTag(tag);
	return Buffer.concat([d.update(body), d.final()]).toString("utf8");
}
