import "dotenv/config";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";
import { tryGetCloudflareContext } from "./cf";

type Db = NodePgDatabase<typeof schema>;

const isLocalDb =
  process.env.DATABASE_URL?.includes("localhost") ||
  process.env.DATABASE_URL?.includes("127.0.0.1");

// Local dev, bun tests and seed scripts: one shared pool from DATABASE_URL.
let sharedPool: Pool | undefined;
let sharedDb: Db | undefined;

function getSharedPool(): Pool {
  if (!sharedPool) {
    sharedPool = new Pool({
      connectionString: process.env.DATABASE_URL!,
      ssl: isLocalDb ? false : { rejectUnauthorized: false },
    });
  }
  return sharedPool;
}

// On Cloudflare Workers a connection cannot be shared between requests,
// so each request gets its own small pool, going through Hyperdrive.
const perRequest = new WeakMap<object, { pool: Pool; db: Db }>();

function resolve(): { pool: Pool; db: Db } {
  const cf = tryGetCloudflareContext();
  const hyperdrive = (cf?.env as { HYPERDRIVE?: { connectionString: string } } | undefined)
    ?.HYPERDRIVE;

  if (cf && hyperdrive) {
    const key = cf.ctx as unknown as object;
    let entry = perRequest.get(key);
    if (!entry) {
      // No ssl option: the app talks to the local Hyperdrive proxy;
      // Hyperdrive handles TLS to Supabase.
      const pool = new Pool({
        connectionString: hyperdrive.connectionString,
        max: 3,
        maxUses: 1,
      });
      entry = { pool, db: drizzle(pool, { schema }) };
      perRequest.set(key, entry);
    }
    return entry;
  }

  const pool = getSharedPool();
  if (!sharedDb) sharedDb = drizzle(pool, { schema });
  return { pool, db: sharedDb };
}

// `db` and `pool` keep the same names and shape for every existing import.
// They resolve the right connection lazily, at call time.
function lazy<T extends object>(pick: () => T): T {
  return new Proxy({} as T, {
    get(_t, prop) {
      const target = pick() as Record<string | symbol, unknown>;
      const value = target[prop];
      return typeof value === "function" ? (value as Function).bind(target) : value;
    },
    has(_t, prop) {
      return prop in (pick() as object);
    },
  });
}

export const db: Db = lazy(() => resolve().db);
export const pool: Pool = lazy(() => resolve().pool);
