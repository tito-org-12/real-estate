/* The signed-in person, read on the website's server (layouts, pages). Asks the API with the
   visitor's cookie (utils/orpc.ts forwards it). Use it only in server code. */
import { client } from "@/utils/orpc";

export async function getMe() {
	try {
		return await client.me.get();
	} catch {
		return null;
	}
}
