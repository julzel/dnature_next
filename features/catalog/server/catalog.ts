import "server-only";
import { cache } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { getContentfulEntries } from "@/features/content/server/contentful";
import type { ContentfulAsset, ContentfulEntry, ProductContentFields } from "@/features/content/types/contentful";
import { IntegrationError } from "@/lib/server/integration-error";
import { joinProducts } from "../lib/join-products";
import type { AvifyProduct } from "../types/avify";
import type { CatalogProduct } from "../types/catalog";
import { locationStockIndex } from "@dnature/feeding-engine/avify";
import { onlineLocationId } from "@dnature/feeding-engine/catalog";
import { getInventoryPages, locationId, type InventoryPage } from "./avify";

const AVIFY_PAGE_SIZE = 100;
const CONTENTFUL_PAGE_SIZE = 1000;

type PublishedProductContent = {
  entries: ContentfulEntry<ProductContentFields>[];
  assets: ContentfulAsset[];
};

// The store uses one inventory location. Overlapping cart and quote requests
// can share the same pagination, but never reuse a settled price or failure.
let loadingInventory: Promise<AvifyProduct[]> | undefined;
// Only remember how many pages to ask for. A warm read can request all six
// pages together, and the new first pages always determine the actual totals.
let pageHint = { catalog: 1, stock: 1 };
export function loadAvifyCatalog(): Promise<AvifyProduct[]> {
  loadingInventory ??= fetchInventory().finally(() => { loadingInventory = undefined; });
  return loadingInventory;
}

async function fetchInventory(): Promise<AvifyProduct[]> {
  const location = locationId(undefined);
  const catalog: AvifyProduct[] = [];
  const stock: AvifyProduct[] = [];
  const feeds = { catalog, stock };
  const totals: Partial<Record<InventoryPage["scope"], number>> = {};
  const limits = location ? { ...pageHint } : { catalog: 1, stock: 0 };
  const next = { catalog: 1, stock: 1 };
  while (next.catalog <= limits.catalog || next.stock <= limits.stock) {
    const batch: InventoryPage[] = [];
    for (const scope of ["catalog", "stock"] as const) {
      const end = Math.min(limits[scope], next[scope] + (location ? 2 : 0));
      while (next[scope] <= end) batch.push({ scope, page: next[scope]++ });
    }
    for (const { scope, page, totalCount, products } of await inventoryBatch(batch, location)) {
      if (page === 1) {
        totals[scope] = totalCount;
        limits[scope] = Math.max(1, Math.ceil(totalCount / AVIFY_PAGE_SIZE));
      }
      const expected = Math.min(AVIFY_PAGE_SIZE, Math.max(0, totalCount - (page - 1) * AVIFY_PAGE_SIZE));
      if (totalCount !== totals[scope] || products.length !== expected) {
        throw new IntegrationError("Avify", "INVALID_RESPONSE", "Avify catalog changed during pagination.");
      }
      feeds[scope].push(...products);
    }
  }
  checkInventory(catalog, totals.catalog);
  if (!location) return catalog;
  checkInventory(stock, totals.stock);
  pageHint = limits;
  // Never use local prices/status, or fill missing warehouse records from global stock.
  const stockFor = locationStockIndex(stock.map(product => ({
    ...stockFields(product), children: product.children.map(stockFields),
  })));
  return catalog.map(product => ({ ...product, ...stockFor(product.sku),
    children: product.children.map(child => ({ ...child, ...stockFor(child.sku) })) }));
}

function stockFields(item: AvifyProduct["children"][number]) {
  return { sku: item.sku, qty: item.qty, reserved: item.reserved ?? null, onDemand: item.onDemand ?? false };
}

// Retry only idempotent inventory reads, within the interactive request budget.
async function inventoryBatch(batch: InventoryPage[], locationId: number | null) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await getInventoryPages(batch, locationId, AVIFY_PAGE_SIZE);
    } catch (error) {
      if (!(error instanceof IntegrationError) || error.status !== 429 || attempt >= 2) throw error;
      const seconds = error.retryAfterSeconds ?? 2 ** attempt;
      if (seconds > 3) throw error;
      await new Promise(resolve => setTimeout(resolve, seconds * 1000));
    }
  }
}

function checkInventory(products: AvifyProduct[], total: number | undefined) {
  const skus = products.flatMap(p => [p.sku, ...p.children.map(c => c.sku)]);
  if (products.length !== total || skus.some(sku => !sku.trim()) || new Set(skus).size !== skus.length) {
    throw new IntegrationError("Avify", "INVALID_RESPONSE", "Incomplete catalog or duplicate SKU.");
  }
}

export async function loadPublishedProductContent(): Promise<PublishedProductContent> {
  const entries: ContentfulEntry<ProductContentFields>[] = [];
  const assets = new Map<string, ContentfulAsset>();
  let total: number | undefined;
  for (let skip = 0; total === undefined || skip < total; skip += CONTENTFUL_PAGE_SIZE) {
    const page = await getContentfulEntries<ProductContentFields>({
      contentType: "product", limit: CONTENTFUL_PAGE_SIZE, skip, include: 1,
    });
    if (total !== undefined && page.total !== total) {
      throw new IntegrationError("Contentful", "INVALID_RESPONSE", "Contentful catalog changed during pagination.");
    }
    total = page.total;
    if (page.items.length === 0 && skip < total) {
      throw new IntegrationError("Contentful", "INVALID_RESPONSE", "Contentful returned an incomplete catalog.");
    }
    entries.push(...page.items);
    for (const asset of page.includes?.Asset ?? []) assets.set(asset.sys.id, asset);
  }
  if (entries.length !== total) {
    throw new IntegrationError("Contentful", "INVALID_RESPONSE", "Contentful returned an incomplete catalog.");
  }
  return { entries, assets: [...assets.values()] };
}

async function getCachedProductContent(): Promise<PublishedProductContent> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  cacheTag("contentful-products");
  return loadPublishedProductContent();
}

async function getShortLivedAvifyCatalog(): Promise<AvifyProduct[]> {
  "use cache";
  cacheLife({ stale: 15, revalidate: 30, expire: 120 });
  return loadAvifyCatalog();
}

/** Both quotation channels use the same fulfillment location. */
function checkLocation() {
  if (locationId(undefined) !== onlineLocationId) {
    throw new IntegrationError("Avify", "CONFIGURATION", "Check the online fulfillment location.");
  }
}

/** Published parent products only. Avify prices and stock are read fresh on each call. */
export async function getCatalogProducts(): Promise<CatalogProduct[]> {
  checkLocation();
  const [products, content] = await Promise.all([loadAvifyCatalog(), loadPublishedProductContent()]);
  return joinProducts(products, content.entries, content.assets);
}

/** One joined snapshot per render; the underlying caches retain their own freshness windows. */
export const getBrowseCatalogProducts = cache(async function getBrowseCatalogProducts(): Promise<CatalogProduct[]> {
  const [products, content] = await Promise.all([getShortLivedAvifyCatalog(), getCachedProductContent()]);
  return joinProducts(products, content.entries, content.assets);
});

export async function getCatalogProductBySku(sku: string): Promise<CatalogProduct | null> {
  return (await getCatalogProductsBySkus([sku]))[0] ?? null;
}

/** Avify currently ignores its SKU filter, so selection must follow complete pagination. */
export async function loadAvifyProductsBySkus(skus: string[]): Promise<AvifyProduct[]> {
  if (!Array.isArray(skus) || !skus.length || skus.length > 100 || skus.some((sku) => typeof sku !== "string" || !sku.trim() || sku.length > 200)) {
    throw new RangeError("Provide between 1 and 100 valid product SKUs.");
  }
  const requested = new Set(skus);
  return (await loadAvifyCatalog()).filter((product) => requested.has(product.sku));
}

/** One fresh, fully paginated inventory snapshot shared by all checkout lines. */
export async function getCatalogProductsBySkus(skus: string[]): Promise<CatalogProduct[]> {
  checkLocation();
  const [products, content] = await Promise.all([
    loadAvifyProductsBySkus(skus),
    loadPublishedProductContent(),
  ]);
  return joinProducts(products, content.entries, content.assets);
}
