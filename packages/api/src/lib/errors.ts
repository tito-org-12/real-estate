import { ORPCError } from "@orpc/server";

/** Postgres refused a second row with the same unique value (drizzle wraps the pg error in cause) */
export function isUnique(e: unknown): boolean {
	const code = (x: unknown) =>
		typeof x === "object" && x !== null && "code" in x
			? (x as { code: unknown }).code
			: undefined;
	return (
		code(e) === "23505" ||
		(typeof e === "object" &&
			e !== null &&
			"cause" in e &&
			code((e as { cause: unknown }).cause) === "23505")
	);
}

export const notFound = (what = "This home") =>
	new ORPCError("NOT_FOUND", { message: `${what} is not here any more.` });

export const changed = () =>
	new ORPCError("CONFLICT", {
		message: "Someone changed this home. Open it again.",
	});

export const cannot = (message: string) =>
	new ORPCError("BAD_REQUEST", { message });

/** for ilike: a typed % or _ is a letter, not a pattern */
export const likeText = (s: string) =>
	`%${s.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
