import "server-only";
import { selectFeaturedSnacks } from "../lib/featured-snacks";
import { getBrowseCatalogProducts } from "./catalog";
import { getRecentCatalogSales } from "./recent-sales";

export async function getFeaturedSnacks() {
  const [catalog, buckets] = await Promise.all([getBrowseCatalogProducts(), getRecentCatalogSales()]);
  return selectFeaturedSnacks(catalog, buckets);
}
