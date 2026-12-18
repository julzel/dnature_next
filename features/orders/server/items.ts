import "server-only";
import type { CartItem, Allocation } from "@/features/cart/types/cart";
import { allocations } from "@/features/cart/lib/allocations";
import { readHousehold } from "@/features/account/server/household";
import { CommerceError, type Sql } from "./sql";

export async function attachPets(items: CartItem[], source: CartItem[], owner?: string) {
  const ids =
    owner && source.some((i) => i.allocations?.length)
      ? new Set((await readHousehold(owner)).pets.map((p) => p.id))
      : null;
  return items.map((item) => {
    const parts = allocations(source.find((i) => i.sku === item.sku)?.allocations, item.quantity);
    if (owner && parts.some((a) => !ids?.has(a.pet)))
      throw new CommerceError("Revisá las mascotas asignadas antes de continuar.");
    return parts.length && owner ? { ...item, allocations: parts } : item;
  });
}

function tables(target: "cart" | "order") {
  return target === "cart"
    ? { lines: "dn_cart_items", parts: "dn_cart_pet_allocations", key: "owner" }
    : { lines: "dn_order_items", parts: "dn_order_pet_allocations", key: "order_id" };
}

export async function writeItems(sql: Sql, target: "cart" | "order", id: string, items: CartItem[]) {
  const { lines, parts, key } = tables(target);
  for (const [position, { allocations: shares, ...item }] of items.entries()) {
    await sql(
      `INSERT INTO ${lines}(${key},sku,position,item) VALUES ($1,$2,$3,$4)`,
      id,
      item.sku,
      position,
      JSON.stringify(item),
    );
    for (const share of shares ?? [])
      await sql(
        `INSERT INTO ${parts}(${key},sku,pet,quantity) VALUES ($1,$2,$3,$4)`,
        id,
        item.sku,
        share.pet,
        share.quantity,
      );
  }
}

export async function readLines(sql: Sql, target: "cart" | "order", ids: string[]) {
  const result = new Map<string, Map<string, CartItem>>();
  if (!ids.length) return result;
  const { lines, parts, key } = tables(target);
  const placeholders = ids.map((_, index) => "$" + (index + 1)).join(",");
  const rows = await sql<{ id: string; sku: string; item: string; pet: string | null; quantity: number }>(
    `SELECT l.${key} AS id,l.sku,l.item,p.pet,p.quantity FROM ${lines} l
    LEFT JOIN ${parts} p ON p.${key}=l.${key} AND l.sku=p.sku WHERE l.${key} IN (${placeholders}) ORDER BY l.position,p.pet`,
    ...ids,
  );
  for (const row of rows) {
    const items = result.get(row.id) ?? new Map<string, CartItem>();
    const item: CartItem = items.get(row.sku) ?? JSON.parse(row.item);
    if (row.pet)
      (item.allocations ??= []).push({ pet: row.pet, quantity: row.quantity } satisfies Allocation);
    items.set(item.sku, item);
    result.set(row.id, items);
  }
  return result;
}

export async function readItems(sql: Sql, target: "cart" | "order", id: string) {
  return [...((await readLines(sql, target, [id])).get(id)?.values() ?? [])];
}
