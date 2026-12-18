"use server";
import { currentCustomer } from "@/features/account/server/session";
import { commerceConfig } from "@/features/orders/server/config";
import { CommerceError, message } from "@/features/orders/server/sql";
import { attachPets } from "@/features/orders/server/items";
import type { CartItem } from "../types/cart";
import { requests } from "../lib/allocations";
import { validateCart } from "../server/validate-cart";
import { accountCart, replaceCart } from "../server/account-cart";

export async function readAccountCart() {
  try {
    const customer = commerceConfig().enabled ? await currentCustomer() : null;
    return customer ? await accountCart(customer.id) : null;
  } catch (error) {
    return { error: message(error, "No pudimos cargar el carrito. Actualizá la página.") };
  }
}

export async function updateAccountCart(owner: string, revision: number, source: CartItem[]) {
  try {
    if (
      !commerceConfig().enabled ||
      !owner ||
      !Number.isSafeInteger(revision) ||
      (await currentCustomer())?.id !== owner ||
      !Array.isArray(source) ||
      source.length > 50
    )
      throw new CommerceError("Revisá tu sesión y volvé a cargar el carrito.");
    const old = await accountCart(owner);
    const changed = source.filter(
      (item) =>
        !old.items.some(
          (prev) =>
            prev.sku === item.sku &&
            prev.parentSku === item.parentSku &&
            prev.quantity === item.quantity &&
            prev.price === item.price,
        ),
    );
    if (new Set(source.map((i) => i.sku)).size !== source.length)
      throw new CommerceError("Revisá las cantidades.");
    const checked = changed.length ? await validateCart(requests(changed)) : { ok: true as const, items: [] };
    if (!checked.ok) throw new CommerceError(checked.issues?.[0]?.message ?? checked.message);
    const clean = source.map((item) => {
      const line = [...checked.items, ...old.items].find((i) => i.sku === item.sku)!;
      return { ...line, allocations: undefined };
    });
    return await replaceCart(owner, revision, await attachPets(clean, source, owner));
  } catch (error) {
    return { error: message(error, "No pudimos guardar el carrito. Volvé a intentarlo.") };
  }
}
