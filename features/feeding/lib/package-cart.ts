import { CartStorageError } from "@/features/cart/lib/cart-storage";
import type { CartItem } from "@/features/cart/types/cart";
import { allocations } from "@/features/cart/lib/allocations";
import type { FeedingPackage, HouseholdQuote } from "./result";

export function mergePackage(items: CartItem[], pack: Pick<FeedingPackage, "ready" | "lines">) {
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

// Cart allocations represent whole units. Leave shared jars and boxes on the
// household order rather than assigning the entire container to one pet.
export function assignPackage(checked: CartItem[], previous: CartItem[], pack: FeedingPackage | HouseholdQuote, petId?: string) {
  return checked.map(item => {
    const shares = new Map((previous.find(old => old.sku === item.sku)?.allocations ?? []).map(a => [a.pet, a.quantity]));
    for (const line of pack.lines) {
      if (line.sku !== item.sku) continue;
      const owner = petId ?? ("petId" in line && typeof line.petId === "string" ? line.petId : undefined);
      if (owner) shares.set(owner, (shares.get(owner) ?? 0) + line.quantity);
    }
    return { ...item, allocations: allocations([...shares].map(([pet, quantity]) => ({ pet, quantity })), item.quantity) };
  });
}

/** Ignore fetch timestamps, but require renewed consent for changed contents or portions. */
export function packageFingerprint(pack: FeedingPackage | HouseholdQuote) {
  const lines = pack.lines.map(line => [
    line.parentSku, line.sku, line.name, line.presentation, line.quantity, line.price, line.role, line.note,
    "petId" in line ? line.petId : undefined,
  ]);
  const totals = "totals" in pack ? pack.totals : pack;
  return JSON.stringify([lines, totals.subtotal, totals.discount ?? 0, totals.iva, totals.total,
    "portions" in pack ? pack.portions : [pack.id, pack.mixDailyGrams, pack.complementDailyGrams]]);
}
