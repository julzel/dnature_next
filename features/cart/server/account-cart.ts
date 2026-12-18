import "server-only";
import { transaction, CommerceError } from "@/features/orders/server/sql";
import { readItems, writeItems } from "@/features/orders/server/items";
import type { CartItem } from "../types/cart";

export function accountCart(owner: string) {
  return transaction(async (sql) => {
    const [cart] = await sql<{ revision: number }>("SELECT revision FROM dn_carts WHERE owner=$1", owner);
    return { owner, revision: cart?.revision ?? 0, items: await readItems(sql, "cart", owner) };
  });
}

export function replaceCart(owner: string, revision: number, items: CartItem[]) {
  return transaction(async (sql) => {
    await sql("INSERT INTO dn_carts(owner) VALUES ($1) ON CONFLICT(owner) DO NOTHING", owner);
    const updated = await sql(
      "UPDATE dn_carts SET revision=revision+1 WHERE owner=$1 AND revision=$2 RETURNING revision",
      owner,
      revision,
    );
    if (!updated.length)
      throw new CommerceError("El carrito cambió en otro dispositivo. Revisalo e intentá de nuevo.");
    await sql("DELETE FROM dn_cart_items WHERE owner=$1", owner);
    await writeItems(sql, "cart", owner, items);
    return { owner, revision: revision + 1, items };
  });
}
