import "server-only";
import { Pool } from "pg";
import { transaction } from "./transaction";
import { withAccounts } from "./database";
import { householdSchema, type Household } from "../model";

export async function readHousehold(owner: string): Promise<Household> {
  return withAccounts(async ({ db }) => {
    const sql = "SELECT revision, household FROM dn_households WHERE owner_id = $1";
    const row =
      db instanceof Pool ? (await db.query(sql, [owner])).rows[0] : db.prepare(sql).get({ $1: owner });
    return row
      ? { revision: row.revision, ...householdSchema.parse(JSON.parse(row.household)) }
      : { revision: 0, pets: [] };
  });
}

// A single compare-and-swap keeps multi-pet imports atomic across tabs and devices.
export async function writeHousehold(owner: string, { pets, revision }: Household, removedPet?: string) {
  const data = JSON.stringify(householdSchema.parse({ pets }));
  return transaction(async (sql) => {
    const rows =
      revision === 0
        ? await sql(
            "INSERT INTO dn_households(owner_id, household, revision) VALUES ($1, $2, 1) ON CONFLICT(owner_id) DO NOTHING RETURNING revision",
            owner,
            data,
          )
        : await sql(
            "UPDATE dn_households SET household = $2, revision = revision + 1 WHERE owner_id = $1 AND revision = $3 RETURNING revision",
            owner,
            data,
            revision,
          );
    if (!rows.length) return false;
    if (removedPet) {
      await sql(
        "UPDATE dn_carts SET revision=revision+1 WHERE owner=$1 AND EXISTS (SELECT 1 FROM dn_cart_pet_allocations WHERE owner=$1 AND pet=$2)",
        owner,
        removedPet,
      );
      await sql("DELETE FROM dn_cart_pet_allocations WHERE owner=$1 AND pet=$2", owner, removedPet);
      await sql(
        "DELETE FROM dn_order_pet_allocations WHERE order_id IN (SELECT id FROM dn_orders WHERE owner=$1) AND pet=$2",
        owner,
        removedPet,
      );
    }
    return true;
  });
}
