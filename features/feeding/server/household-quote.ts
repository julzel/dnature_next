import "server-only";
import { buildQuote } from "@dnature/feeding-engine";
import { getCatalogProducts } from "@/features/catalog/server/catalog";
import type { CatalogProduct } from "@/features/catalog/types/catalog";
import { orderTotals } from "@/features/checkout/lib/checkout";
import { householdQuoteSchema, type HouseholdRequest } from "../lib/intake";
import { commercialIssues, purchaseIssue, quoteMetadata } from "./commercial";
import type { HouseholdQuote } from "../lib/result";
import { quotationSnapshot } from "./catalog-adapter";
import { publicLine, quoteOptions, quotePet } from "./quote";

export function calculateHousehold(input: HouseholdRequest, catalog: CatalogProduct[]): HouseholdQuote {
  const { days, selections } = householdQuoteSchema.parse(input);
  const products = new Map(catalog.map(product => [product.sku, product]));
  const snapshot = quotationSnapshot(catalog, new Date().toISOString());
  const metadata = quoteMetadata(snapshot.loadedAt, snapshot.loadedAt);
  const { summary } = buildQuote({
    pets: selections.map(({ pet, choice }) => ({ ...quotePet(pet), choice })),
    selectedPackagesOnly: true,
    options: quoteOptions(days),
    catalog: snapshot,
    catalogState: "ready",
  });
  const blocked = (issues: string[], details = commercialIssues(summary.issues)): HouseholdQuote => ({
    ...metadata, days, ready: false, issues, commercialIssues:details, lines: [], portions: [], mixes: [], packagingSavings: 0,
    totals: orderTotals([], "", ""),
  });
  if (!summary.ready) return blocked(summary.pending);

  // Only whole purchased units enter stock and checkout. A shared container
  // cannot also be counted as a purchase by each of its consumers.
  const lines = [
    ...summary.selected.flatMap(({ entry, pack }) => pack.lines.map(line => ({ ...publicLine(line, products), petId: entry.id }))),
    ...summary.familyMixes.flatMap(group => group.lines.map(line => publicLine(line, products))),
    ...summary.familyProducts.flatMap(group => group.lines.map(line => publicLine(line, products))),
    ...summary.familyEggs.map(group => ({ ...publicLine(group.line, products),
      petId: group.allocations.length === 1 ? group.allocations[0].petId : undefined })),
  ];
  const failed = purchaseIssue(lines, products);
  if (failed) return blocked([failed.message], [failed]);
  const totals = orderTotals(lines, "", "");
  if (totals.subtotal !== Math.round(summary.subtotal) || totals.subtotal - (totals.discount ?? 0) !== Math.round(summary.total)) {
    const message = "No pudimos confirmar el importe de la compra. Volvé a calcularla.";
    return blocked([message], [{code:"TOTAL_MISMATCH",message}]);
  }
  const portions = summary.selected.map(({ entry, pack }) => ({
    id: entry.id, name: entry.name, packageName: pack.name, mix: pack.mixDailyGrams, complement: pack.complementDailyGrams,
    notes: [...new Set([
      ...pack.mixRotation.flavors.map(flavor => `${flavor.name} · ${flavor.days} días`),
      ...pack.complementRotation.products.map(product => `${product.name} · ${product.days} días`),
      pack.eggAllocation?.message,
      ...(pack.productAllocations ?? []).map(a => `${a.name} · ${a.dose?.message ?? `${a.required} ${a.unit} en el período`}`),
      ...pack.lines.filter(line => line.component !== "mix").map(line => `${line.item.catalog.name} · ${line.dose?.message ?? line.reason}`),
      ...pack.warnings.filter(message => !message.startsWith("Estimación del piloto:")),
    ].filter((message): message is string => !!message))],
  }));
  const mixes = summary.familyMixes.map(group => ({ name: group.name, required: group.requiredGrams, remaining: group.remainingGrams }));
  return {
    ...metadata, days, ready: true, issues: [], commercialIssues: [], lines, portions, mixes, totals,
    packagingSavings: Math.max(0, Math.round(summary.separateSubtotal ?? summary.subtotal) - totals.subtotal),
  };
}

export async function createHouseholdQuote(input: HouseholdRequest) {
  return calculateHousehold(input, await getCatalogProducts());
}
