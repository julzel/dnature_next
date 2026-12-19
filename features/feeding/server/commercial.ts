import "server-only";
import { engineVersion, type PackageResult } from "@dnature/feeding-engine";
import source from "@dnature/feeding-engine/catalog-source";
import { productOptions } from "@/features/catalog/lib/product-offer";
import type { CatalogProduct } from "@/features/catalog/types/catalog";
import { validOrderItems } from "@/features/checkout/lib/checkout";
import { mergePackage } from "../lib/package-cart";
import type { CommercialIssue, FeedingLine } from "../lib/result";

export function quoteMetadata(calculatedAt: string, inventoryAt: string | null) {
  return { version: "guided-feeding-v1", engineVersion, calculatedAt, inventoryAt,
    assortment: "online" as const, catalogRevision: source.sha256 + "@" + engineVersion };
}

export function commercialIssues(issues: PackageResult["issues"]): CommercialIssue[] {
  return issues.filter(issue => issue.severity === "blocking").map(({code, message, petId, packageId}) =>
    ({ code, message, petId, packageId }));
}

/** Check actual purchased units once, including repeated lines and shared containers. */
export function purchaseIssue(lines: FeedingLine[], products: Map<string, CatalogProduct>): CommercialIssue | null {
  if (!lines.length) return { code: "MISSING_COMPONENT", message: "Faltan productos para completar el paquete." };
  const requests = mergePackage([], { ready:true, lines });
  if (!validOrderItems(requests)) return { code:"CART_LIMIT", message:"Esta compra supera los límites del carrito. Consultanos para coordinarla." };
  for (const item of requests) {
    const product = products.get(item.parentSku);
    const offer = product && productOptions(product.commerce).find(option => option.sku === item.sku);
    if (!offer) return { code:"INACTIVE_OFFER", message:"Una presentación ya no está disponible." };
    if (offer.price !== item.expectedPrice) return { code:"MISSING_PRICE", message:"Necesitamos confirmar el precio de una presentación." };
    if (offer.quantityAvailable === null) return { code:"UNKNOWN_AVAILABILITY", message:"Necesitamos confirmar las existencias." };
    if (!offer.inStock || item.quantity > offer.quantityAvailable) return { code:"INSUFFICIENT_STOCK", message:"No hay suficientes unidades para completar esta compra." };
  }
  return null;
}
