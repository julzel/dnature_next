"use server";

import { validateCart } from "../server/validate-cart";
import type { CartItemRequest } from "../types/cart";

export async function validateCartAction(items: CartItemRequest[]) {
  try { return await validateCart(items); }
  catch { return { ok: false as const, message: "No pudimos verificar precios y existencias. Intentá de nuevo." }; }
}
