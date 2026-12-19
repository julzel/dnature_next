import { onlineOffer } from "@dnature/feeding-engine/avify";
import type { AvifyProduct } from "../types/avify";
import type { ProductOption } from "../types/product-option";

export type ProductOffer = { price: number | null; inStock: boolean; fromPrice: boolean };

export function productOffer(product: AvifyProduct): ProductOffer {
  const options = productOptions(product);
  const stocked = options.filter(option => option.inStock);
  const prices = (stocked.length ? stocked : options).flatMap(option => option.price === null ? [] : [option.price]);
  return { price: prices.length ? Math.min(...prices) : null, inStock: stocked.length > 0, fromPrice: !!product.children.length };
}

/** Price, availability and quantity must always describe the same physical SKU. */
export function productOptions(product: AvifyProduct): ProductOption[] {
  if (product.onlineVerified === false || product.status !== "active") return [];
  const variants = product.children.length ? product.children : [product];
  return variants.filter(variant => variant.status === "active" && variant.name.trim() && variant.sku.trim())
    .map(variant => ({ sku: variant.sku, name: product.children.length ? variant.name : product.verifiedPresentation || "Presentación única", ...onlineOffer(variant) }));
}
