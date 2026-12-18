import type { Allocation, CartItem } from "../types/cart";

export function allocations(input: unknown, limit: number): Allocation[] {
  if (input == null) return [];
  if (!Array.isArray(input) || input.length > 24) throw new Error("Invalid allocations");
  const quantities = new Map<string, number>();
  let total = 0;
  for (const entry of input) {
    if (
      !entry ||
      typeof entry.pet !== "string" ||
      !entry.pet ||
      entry.pet.length > 100 ||
      !Number.isSafeInteger(entry.quantity) ||
      entry.quantity < 1 ||
      (total += entry.quantity) > limit
    ) {
      throw new Error("Invalid allocation");
    }
    quantities.set(entry.pet, (quantities.get(entry.pet) ?? 0) + entry.quantity);
  }
  return [...quantities].map(([pet, quantity]) => ({ pet, quantity }));
}

export function resize(item: CartItem, previous?: CartItem) {
  let remaining = item.quantity;
  const next = (previous?.allocations ?? [])
    .map(({ pet, quantity }) => {
      const units = Math.min(quantity, remaining);
      remaining -= units;
      return { pet, quantity: units };
    })
    .filter((a) => a.quantity);
  return next.length ? { ...item, allocations: next } : item;
}

export function combine(items: CartItem[], more: CartItem[]) {
  const result = new Map(items.map((i) => [i.sku, i]));
  for (const item of more) {
    const old = result.get(item.sku);
    const quantity = (old?.quantity ?? 0) + item.quantity;
    result.set(item.sku, {
      ...item,
      quantity,
      allocations: allocations([...(old?.allocations ?? []), ...(item.allocations ?? [])], quantity),
    });
  }
  return [...result.values()];
}

export function requests(items: CartItem[]) {
  return items.map(({ parentSku, sku, price, quantity }) => ({
    parentSku,
    sku,
    quantity,
    expectedPrice: price,
  }));
}
