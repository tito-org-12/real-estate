#!/usr/bin/env node
/* Make the .env files and set the ports the project runs on.

     pnpm env:setup                          asks for the ports (Enter keeps the one shown)
     pnpm env:setup --web 4001 --server 4000 sets them without asking

   A missing .env (apps/web, apps/server) is copied from its .env.example (the server gets a new BETTER_AUTH_SECRET).
   An .env that exists keeps everything; only the port settings change: PORT, and the local addresses
   that name the other app (SERVER_URL, SITE_URL, BETTER_AUTH_URL, CORS_ORIGIN). An address that is
   not on localhost, such as a production one, is never changed. */
import { randomBytes } from "node:crypto";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const WEB = join(root, "apps/web/.env");
const SERVER = join(root, "apps/server/.env");

/** --web 4001 --server 4000 */
function flag(name) {
	const i = process.argv.indexOf(`--${name}`);
	return i > 0 ? process.argv[i + 1] : undefined;
}

const read = (file) => (existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {});
const portOf = (url) => {
	try {
		const u = new URL(url);
		return u.hostname === "localhost" || u.hostname === "127.0.0.1" ? u.port : "";
	} catch {
		return "";
	}
};

function valid(p) {
	const n = Number(p);
	return Number.isInteger(n) && n >= 1024 && n <= 65535;
}

/** whether something on this machine already listens on the port */
const busy = (port) =>
	new Promise((resolve) => {
		const s = createServer()
			.once("error", () => resolve(true))
			.once("listening", () => s.close(() => resolve(false)))
			.listen(port, "127.0.0.1");
	});

/** copy .env.example the first time; returns true when the file was made now */
function ensure(file) {
	if (existsSync(file)) return false;
	copyFileSync(`${file}.example`, file);
	return true;
}

/** set KEY=value in the file: change the line if it is there (commented or not), else add it */
function setKey(file, key, value, { onlyLocal = false } = {}) {
	const text = readFileSync(file, "utf8");
	const line = new RegExp(`^#?\\s*${key}=(.*)$`, "m");
	const m = text.match(line);
	if (m && onlyLocal && m[1].trim() && !portOf(m[1].trim())) return "kept (not localhost)";
	const next = m ? text.replace(line, `${key}=${value}`) : `${text.replace(/\n?$/, "\n")}${key}=${value}\n`;
	if (next !== text) writeFileSync(file, next);
	return m && m[0] === `${key}=${value}` ? "unchanged" : "set";
}

async function main() {
	const web = read(WEB);
	const server = read(SERVER);
	// what the files say now, else the usual ports
	let webPort = flag("web") ?? web.PORT ?? portOf(server.SITE_URL ?? "") ?? "3001";
	let serverPort = flag("server") ?? server.PORT ?? portOf(web.SERVER_URL ?? "") ?? "3000";
	webPort ||= "3001";
	serverPort ||= "3000";

	if (process.stdin.isTTY && !flag("web") && !flag("server")) {
		const rl = createInterface({ input: process.stdin, output: process.stdout });
		webPort = (await rl.question(`Website port [${webPort}]: `)).trim() || webPort;
		serverPort = (await rl.question(`API server port [${serverPort}]: `)).trim() || serverPort;
		rl.close();
	}
	for (const [name, p] of [
		["website", webPort],
		["API server", serverPort],
	])
		if (!valid(p)) throw new Error(`The ${name} port must be a number from 1024 to 65535, not "${p}".`);
	if (webPort === serverPort) throw new Error("The website and the API server need different ports.");

	const madeWeb = ensure(WEB);
	const madeServer = ensure(SERVER);
	const site = `http://localhost:${webPort}`;
	const api = `http://localhost:${serverPort}`;
	const report = [];
	const put = (file, key, value, o) => report.push([file === WEB ? "apps/web" : "apps/server", key, value, setKey(file, key, value, o)]);

	put(WEB, "PORT", webPort);
	put(WEB, "SITE_URL", site, { onlyLocal: true });
	put(WEB, "SERVER_URL", api, { onlyLocal: true });
	put(SERVER, "PORT", serverPort);
	put(SERVER, "SITE_URL", site, { onlyLocal: true });
	put(SERVER, "BETTER_AUTH_URL", site, { onlyLocal: true });
	put(SERVER, "CORS_ORIGIN", site, { onlyLocal: true });

	// a new server .env needs a sign-in secret; an existing one keeps its own
	if (madeServer || !read(SERVER).BETTER_AUTH_SECRET)
		setKey(SERVER, "BETTER_AUTH_SECRET", randomBytes(32).toString("base64"));

	console.log(madeWeb ? "Made apps/web/.env from .env.example" : "apps/web/.env exists: only the ports were checked");
	console.log(madeServer ? "Made apps/server/.env from .env.example" : "apps/server/.env exists: only the ports were checked");
	for (const [app, key, value, what] of report) console.log(`  ${app}  ${key}=${value}  ${what}`);
	for (const [name, p] of [
		["website", webPort],
		["API server", serverPort],
	])
		if (await busy(Number(p))) console.log(`Note: something already uses port ${p} (the ${name}'s). Stop it, or choose another port.`);
	console.log("\nStart both with: pnpm dev");
	if (madeServer) console.log("Then fill in the keys in apps/server/.env (Resend, Cloudinary) when you have them.");
}

main().catch((e) => {
	console.error(e.message);
	process.exit(1);
});
