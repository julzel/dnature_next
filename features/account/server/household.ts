import "server-only";
import { Pool } from "pg";
import { withAccounts } from "./database";
import { householdSchema, type Household } from "../model";

export async function readHousehold(owner: string): Promise<Household> {
  return withAccounts(async ({ db }) => {
    const sql = "SELECT revision, household FROM dn_households WHERE owner_id = $1";
    const row = db instanceof Pool ? (await db.query(sql, [owner])).rows[0] : db.prepare(sql).get({ $1: owner });
    return row ? { revision: row.revision, ...householdSchema.parse(JSON.parse(row.household)) } : { revision: 0, pets: [] };
  });
}

// A single compare-and-swap keeps multi-pet imports atomic across tabs and devices.
export async function writeHousehold(owner: string, { pets, revision }: Household) {
  return withAccounts(async ({ db }) => {
    const data = JSON.stringify(householdSchema.parse({ pets }));
    const sql = revision === 0
      ? "INSERT INTO dn_households(owner_id, household, revision) VALUES ($1, $2, 1) ON CONFLICT(owner_id) DO NOTHING"
      : "UPDATE dn_households SET household = $2, revision = revision + 1 WHERE owner_id = $1 AND revision = $3";
    if (db instanceof Pool) return (await db.query(sql, revision ? [owner, data, revision] : [owner, data])).rowCount === 1;
    return db.prepare(sql).run({ $1: owner, $2: data, ...(revision ? { $3: revision } : {}) }).changes === 1;
  });
}
