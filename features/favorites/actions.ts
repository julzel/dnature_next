"use server";

import { currentCustomer } from "@/features/account/server/session";
import { transaction, type Sql } from "@/features/account/server/transaction";
import { getBrowseCatalogProducts } from "@/features/catalog/server/catalog";
import { favoritesSchema, skuSchema, type Favorite } from "./model";

async function read(sql: Sql, owner: string) {
  const rows = await sql<Favorite>(
    'SELECT parent_sku AS "parentSku", saved_at AS "savedAt" FROM dn_favorites WHERE owner_id=$1 ORDER BY saved_at DESC',
    owner,
  );
  return rows.map(({ parentSku, savedAt }) => ({ parentSku, savedAt }));
}

export async function getFavorites() {
  const customer = await currentCustomer();
  if (!customer) return null;
  const owner = customer.id;
  return { owner, items: await transaction((sql) => read(sql, owner)) };
}

async function checkOwner(owner: string) {
  const customer = await currentCustomer();
  if (!customer || customer.id !== owner) throw new Error("Session changed");
}

async function save(owner: string, items: Favorite[]) {
  const published = new Set((await getBrowseCatalogProducts()).map((product) => product.sku));
  return transaction(async (sql) => {
    for (const item of items) {
      if (!published.has(item.parentSku)) continue;
      await sql(
        `INSERT INTO dn_favorites(owner_id,parent_sku,saved_at) VALUES ($1,$2,$3)
        ON CONFLICT(owner_id,parent_sku) DO UPDATE SET saved_at=excluded.saved_at
        WHERE excluded.saved_at > dn_favorites.saved_at RETURNING parent_sku`,
        owner,
        item.parentSku,
        new Date(Math.min(Date.now(), Date.parse(item.savedAt))).toISOString(),
      );
    }
    return read(sql, owner);
  });
}

export async function mergeGuestFavorites(owner: string, items: Favorite[]) {
  await checkOwner(owner);
  return save(owner, favoritesSchema.max(1000).parse(items));
}

export async function setFavorite(owner: string, sku: string, selected: boolean) {
  await checkOwner(owner);
  const parentSku = skuSchema.parse(sku);
  if (selected === true) {
    const items = await save(owner, [{ parentSku, savedAt: new Date().toISOString() }]);
    if (!items.some((item) => item.parentSku === parentSku)) throw new Error("Unavailable product");
    return items;
  }
  if (selected !== false) throw new Error("Invalid selection");
  return transaction(async (sql) => {
    await sql(
      "DELETE FROM dn_favorites WHERE owner_id=$1 AND parent_sku=$2 RETURNING parent_sku",
      owner,
      parentSku,
    );
    return read(sql, owner);
  });
}
