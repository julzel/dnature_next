import "server-only";
import { getCatalogProducts } from "@/features/catalog/server/catalog";
import { productPath } from "@/features/catalog/lib/product-path";
import { orderTotals } from "@/features/checkout/lib/checkout";
import type { CatalogProduct } from "@/features/catalog/types/catalog";
import { buildQuote, type QuoteBuildInput, type PackageResult } from "@dnature/feeding-engine";
import { quoteRequestSchema, reviewReason, type QuoteRequest, type FeedingPet } from "../lib/intake";
import type { QuoteResponse, FeedingResult } from "../lib/result";
import { complementPercent } from "../lib/daily-portion";
import { commercialIssues, purchaseIssue, quoteMetadata } from "./commercial";
import { quotationSnapshot } from "./catalog-adapter";

export function quotePet(pet: Extract<FeedingPet, { species: "dog" }>): QuoteBuildInput["pets"][number] {
  if (reviewReason(pet)) throw new Error("Profile requires individual review");
  return { id: pet.id, name: pet.name, profile: { ...pet, health: "healthy", allergyStatus: "no", allergies: [], allergyNotes: "", neutered: pet.neutered === "yes" },
    selected: {}, extras: [], varietyLevel: "medium", complementVarietyLevel: "medium" };
}

export function quoteOptions(days: QuoteRequest["days"]): QuoteBuildInput["options"] {
  return { days, complementPercent, firstPurchase: false, supplementMode: "period" };
}

export function publicLine(line: PackageResult["lines"][number], products: Map<string, CatalogProduct>) {
  const product = products.get(line.item.avify.sku!);
  if (!product || !line.variant.sku) throw new Error("Missing product binding");
  return { parentSku: product.sku, sku: line.variant.sku, name: product.editorial.fields.productName || line.item.catalog.name,
    presentation: product.commerce.children.length ? line.variant.name || line.item.catalog.presentation : line.item.catalog.presentation, href: productPath({ sku: product.sku, slug: product.editorial.fields.urlSlug }),
    quantity: line.quantity, price: line.unitPrice, role: line.role,
    note: line.dose?.message ?? line.snackDecision?.reason ?? line.reason };
}

export function calculateQuote(input: QuoteRequest, catalog: CatalogProduct[], calculatedAt = new Date().toISOString()): QuoteResponse {
  const request = quoteRequestSchema.parse(input);
  const snapshot = quotationSnapshot(catalog, calculatedAt);
  const publicProducts = new Map(catalog.map((product) => [product.sku, product]));
  const pets = request.pets.map((pet): FeedingResult => {
    const base = { id: pet.id, name: pet.name, meals: pet.species === "dog" ? pet.meals : 0, rawDailyGrams: null, dailyGrams: null, packages: [] };
    const review = reviewReason(pet);
    if (review || pet.species !== "dog") return { ...base, review };
    const result = buildQuote({
      pets: [quotePet(pet)], options: quoteOptions(request.days),
      catalog: snapshot, catalogState: "ready",
    }).pets[0].result;
    if (!result || result.referral) return { ...base, review: result?.referral ?? "Necesitamos revisar estos datos antes de estimar la porción." };
    return { ...base, review: null, rawDailyGrams: result.rawDailyGrams, dailyGrams: result.dailyGrams,
      packages: result.packages.map((pack) => {
        const lines = pack.lines.map((line) => publicLine(line, publicProducts));
        const totals = orderTotals(lines, "", "");
        const blockers = commercialIssues(pack.issues);
        const failed = pack.ready && purchaseIssue(lines, publicProducts);
        if (failed) blockers.push(failed);
        return { id: pack.id, name: pack.name, ready: pack.ready && !failed, commercialIssues: blockers, mixDailyGrams: pack.mixDailyGrams, complementDailyGrams: pack.complementDailyGrams,
          lines, subtotal: totals.subtotal, discount: totals.discount, iva: totals.iva, total: totals.total,
          issues: [...new Set(blockers.map(issue => issue.message))],
          notes: [...new Set([pack.formulaNote, pack.varietyWarning, pack.complementVarietyWarning, ...pack.warnings.filter((warning) => !warning.startsWith("Estimación del piloto:"))].filter((note): note is string => Boolean(note)))] };
      }) };
  });
  return { ...quoteMetadata(calculatedAt, request.pets.some(pet => !reviewReason(pet)) ? snapshot.loadedAt : null), days: request.days, pets };
}

export async function createFeedingQuote(input: unknown): Promise<QuoteResponse> {
  const request = quoteRequestSchema.parse(input);
  // Referrals still work when the catalog is unavailable and do not request prices.
  const catalog = request.pets.some((pet) => !reviewReason(pet)) ? await getCatalogProducts() : [];
  return calculateQuote(request, catalog);
}
