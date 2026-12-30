#!/usr/bin/env node
/* Start Next on the port in apps/web/.env (PORT), or 3001. Next itself reads .env only after it has
   chosen a port, so "next dev" alone would ignore it. Set the ports with: pnpm env:setup
     node scripts/next.mjs dev      node scripts/next.mjs start */
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { parseEnv } from "node:util";

const mode = process.argv[2] === "start" ? "start" : "dev";
const file = new URL("../.env", import.meta.url);
const fromFile = existsSync(file) ? parseEnv(readFileSync(file, "utf8")).PORT : undefined;
// a PORT set in the shell wins (hosts such as Render set it), then .env, then 3001
const port = process.env.PORT || fromFile || "3001";

const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
const child = spawn(process.execPath, [next, mode, "--port", port, ...process.argv.slice(3)], {
	stdio: "inherit",
});
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => child.kill(sig));
child.on("exit", (code, signal) => (signal ? process.kill(process.pid, signal) : process.exit(code ?? 0)));
