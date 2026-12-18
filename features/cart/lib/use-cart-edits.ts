import { useState } from "react";
import type { CartItem } from "../types/cart";

export function cartEditKey(item: CartItem) {
  return `${item.sku}:${item.quantity}:${item.price}`;
}

export function useCartEdits(items: CartItem[]) {
  const [editing, setEditing] = useState<Record<string, boolean>>({});
  const hasEdits = items.some((item) => editing[cartEditKey(item)]);

  function handleItemEditing(key: string, isEditing: boolean) {
    setEditing((previous) => ({ ...previous, [key]: isEditing }));
  }

  return { hasEdits, handleItemEditing };
}
