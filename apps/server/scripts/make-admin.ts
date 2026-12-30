/* Make someone an admin. The person signs in once on the website first, then:
     pnpm -F server make-admin someone@example.com
   Staff roles are only given here or by an admin, never by the person themselves. */
import "dotenv/config";
import { db, pool } from "@my-better-t-app/db";
import { activityLog, user } from "@my-better-t-app/db/schema";
import { eq, sql } from "drizzle-orm";

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
	console.error("Write the email: pnpm -F server make-admin someone@example.com");
	process.exit(1);
}
const [u] = await db
	.update(user)
	.set({ staffRole: "admin" })
	.where(eq(sql`lower(${user.email})`, email))
	.returning({ id: user.id, name: user.name });
if (!u) {
	console.error(`No one has signed in with ${email} yet. Sign in on the website first.`);
	await pool.end();
	process.exit(1);
}
await db.insert(activityLog).values({
	actorId: null,
	action: "staff.admin_made",
	subjectId: u.id,
	text: `${u.name || email} was made an admin from the command line`,
});
console.log(`${u.name || email} is now an admin.`);
await pool.end();
