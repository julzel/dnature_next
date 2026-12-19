import "server-only";
import type { CatalogProduct } from "@/features/catalog/types/catalog";
import { productSchema } from "@dnature/feeding-engine/avify";
import { createOnlineCatalogSnapshot, verifiedOnlineRow } from "@dnature/feeding-engine/catalog";

export function quotationSnapshot(products: CatalogProduct[], loadedAt: string) {
  const published = products.filter(product =>
    product.sku === product.commerce.sku && product.reference &&
    verifiedOnlineRow(product.commerce)?.row === product.reference.sourceRow);
  return createOnlineCatalogSnapshot(published.map(product => productSchema.parse(product.commerce)),
    published.map(product => product.sku), loadedAt);
}

export function quotationCatalog(products: CatalogProduct[]) {
  return quotationSnapshot(products, new Date().toISOString()).items;
}
