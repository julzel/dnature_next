import { cartFingerprint } from "@/features/checkout/lib/checkout";
import type { CartItem } from "@/features/cart/types/cart";

// Keep the same request ID after a network interruption, including across reloads.
// The only value persisted is a random id, indexed by a hash of the selection.
export async function checkoutKey(mode: string, owner: string | undefined, items: CartItem[]) {
  const value = JSON.stringify([mode, owner, cartFingerprint(items)]);
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  const name =
    "dn.request." + Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, "0")).join("");
  const key = localStorage.getItem(name) ?? crypto.randomUUID();
  localStorage.setItem(name, key);
  return { key, name };
}
