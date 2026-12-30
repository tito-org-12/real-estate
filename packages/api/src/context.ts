import { auth } from "@my-better-t-app/auth";
import { db } from "@my-better-t-app/db";
import { user } from "@my-better-t-app/db/schema";
import { eq } from "drizzle-orm";

/** the signed-in person, read from the database on every request (so a suspension works at once) */
export type Me = {
	id: string;
	name: string;
	email: string;
	phone: string | null;
	lang: "rw" | "en";
	staffRole: string | null;
	suspendedAt: Date | null;
};

export async function createContext({
	headers,
	ip,
}: {
	headers: Headers;
	/** the visitor's address, for limits */
	ip: string;
}) {
	const session = await auth.api.getSession({ headers });
	let me: Me | null = null;
	if (session?.user?.id) {
		me =
			(await db.query.user.findFirst({
				where: eq(user.id, session.user.id),
				columns: {
					id: true,
					name: true,
					email: true,
					phone: true,
					lang: true,
					staffRole: true,
					suspendedAt: true,
				},
			})) ?? null;
	}
	return { db, me, ip, sessionId: session?.session?.id ?? null };
}

export type Context = Awaited<ReturnType<typeof createContext>>;
