import "server-only";
import { commerceSchema } from "@/features/orders/server/schema";
import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { betterAuth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import { z } from "zod";
import { Pool } from "pg";
import { validPhone } from "@/lib/phone";

type Database = Pool | DatabaseSync;

function localDatabase() {
  if (process.env.NETLIFY || process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    throw new Error("Hosted accounts require ACCOUNT_DATABASE_URL.");
  }
  mkdirSync(".dnature", { recursive: true, mode: 0o700 });
  const test = process.env.ACCOUNT_TEST_DB;
  const path = test === "memory" ? ":memory:"
    : test === "commerce" ? ".dnature/commerce.sqlite"
    : test === "1" ? ".dnature/e2e.sqlite"
    : ".dnature/customers.sqlite";
  const db = new DatabaseSync(path);
  db.exec("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL;");
  return db;
}

function localSecret() {
  const file = ".dnature/session-key";
  try {
    writeFileSync(file, randomBytes(32).toString("hex"), { flag: "wx", mode: 0o600 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
  return readFileSync(file, "utf8");
}

function createAuth(db: Database) {
  const secret = process.env.BETTER_AUTH_SECRET || (db instanceof DatabaseSync ? localSecret() : "");
  const url = process.env.BETTER_AUTH_URL;
  if (secret.length < 32 || (db instanceof Pool && !url)) {
    throw new Error("Configure BETTER_AUTH_URL and BETTER_AUTH_SECRET.");
  }
  return betterAuth({
    appName: "DNAture",
    database: db,
    secret,
    baseURL: url || { allowedHosts: ["localhost:*", "127.0.0.1:*"], protocol: "http" },
    advanced: { useSecureCookies: url ? url.startsWith("https://") : false },
    emailAndPassword: { enabled: true, minPasswordLength: 10, maxPasswordLength: 128 },
    user: {
      additionalFields: {
        phone: { type: "string", required: false, validator: { input: z.string().trim().refine((value) => !value || validPhone(value)) } },
        locality: { type: "string", required: false, validator: { input: z.string().trim().max(120) } },
      },
    },
    rateLimit: { enabled: true, storage: "database" },
    session: { expiresIn: 60 * 60 * 24 * 14 },
    telemetry: { enabled: false },
  });
}

async function initialize(migrate = false) {
  const url = process.env.ACCOUNT_DATABASE_URL;
  const db = url ? new Pool({ connectionString: url, max: 4, connectionTimeoutMillis: 8000 }) : localDatabase();
  const auth = createAuth(db);
  if (migrate || db instanceof DatabaseSync) {
    const migrations = await getMigrations(auth.options);
    await migrations.runMigrations();
    const sql = `CREATE TABLE IF NOT EXISTS dn_households (
      owner_id TEXT PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
      revision INTEGER NOT NULL,
      household TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS dn_favorites (
      owner_id TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
      parent_sku TEXT NOT NULL, saved_at TEXT NOT NULL,
      PRIMARY KEY(owner_id, parent_sku)
    );
    ${commerceSchema}`;
    if (db instanceof Pool) await db.query(sql);
    else db.exec(sql);
  }
  return { db, auth };
}

let client: ReturnType<typeof initialize> | undefined;
function accounts() {
  client ??= initialize().catch((error) => { client = undefined; throw error; });
  return client;
}

// Auth transactions may await password hashing between reading and writing.
// The file-backed dev database has a single writer, even across route bundles.
const local = globalThis as typeof globalThis & { dnatureAccountQueue?: Promise<void> };
export async function withAccounts<T>(run: (client: Awaited<ReturnType<typeof accounts>>) => Promise<T>) {
  if (process.env.ACCOUNT_DATABASE_URL) return run(await accounts());
  const previous = local.dnatureAccountQueue;
  let release!: () => void;
  local.dnatureAccountQueue = new Promise<void>((resolve) => { release = resolve; });
  try {
    await previous;
    return await run(await accounts());
  } finally {
    release();
  }
}

export async function migrateAccounts() {
  const { db } = await initialize(true);
  if (db instanceof Pool) await db.end();
  else db.close();
}
