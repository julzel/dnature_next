import "server-only";
import { getCatalogProductsBySkus } from "@/features/catalog/server/catalog";
import { validOrderItems } from "@/features/checkout/lib/checkout";
import type { CartItemRequest } from "../types/cart";
import { validateCartItem } from "./validate-cart-item";

export async function validateCart(requests: CartItemRequest[], loadProducts = getCatalogProductsBySkus) {
  if (!validOrderItems(requests)) return { ok: false as const, message: "Revisá el carrito: agregá entre 1 y 50 presentaciones, con hasta 999 unidades de cada una." };
  const products = await loadProducts([...new Set(requests.map((item) => item.parentSku))]);
  const bySku = new Map(products.map((product) => [product.sku, product]));
  const results = await Promise.all(requests.map((item) => validateCartItem(item, async (sku) => bySku.get(sku) ?? null)));
  const issues = results.flatMap((result, index) => result.ok ? [] : [{ sku: requests[index].sku, message: result.message }]);
  if (issues.length) return { ok: false as const, message: "Algunos productos cambiaron. Revisá las cantidades y actualizá los productos indicados antes de generar el pedido.", issues };
  const items = results.flatMap((result) => result.ok ? [result.item] : []);
  return { ok: true as const, items };
}
