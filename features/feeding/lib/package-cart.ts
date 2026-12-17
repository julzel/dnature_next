import { CartStorageError } from "@/features/cart/lib/cart-storage";
import type { CartItem } from "@/features/cart/types/cart";
import type { FeedingPackage } from "./result";

export function mergePackage(items: CartItem[], pack: FeedingPackage) {
  if (!pack.ready || !pack.lines.length) throw new CartStorageError("Hay productos pendientes de revisión.");
  const merged = new Map(items.map(({ sku, parentSku, price, quantity }) => [sku, { sku, parentSku, expectedPrice: price, quantity }]));
  for (const { parentSku, sku, quantity, price } of pack.lines) {
    const current = merged.get(sku);
    if (!parentSku || (current && (current.expectedPrice !== price || current.parentSku !== parentSku))) {
      throw new CartStorageError("Esta propuesta no coincide con los datos actuales. Revisá el carrito y volvé a calcular el plan.");
    }
    merged.set(sku, { parentSku, sku, quantity: (current?.quantity ?? 0) + quantity, expectedPrice: price });
  }
  return [...merged.values()];
}
