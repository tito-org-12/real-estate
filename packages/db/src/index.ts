/* The database. node-postgres works with Neon (its pooled address) and with a local Postgres,
   and unlike Neon's HTTP driver it has transactions. */
import dotenv from "dotenv";

if (process.env.NODE_ENV !== "production") {
	dotenv.config({ path: "../../apps/server/.env" });
}

import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import * as schema from "./schema";

if (!process.env.DATABASE_URL) {
	throw new Error("DATABASE_URL is missing. See apps/server/.env.example.");
}

export const pool = new Pool({
	connectionString: process.env.DATABASE_URL,
	max: Number(process.env.DATABASE_POOL_MAX) || 10,
});

export const db = drizzle(pool, { schema });
export type Db = typeof db;
/** db, or the transaction inside db.transaction(...) */
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0] | Db;
