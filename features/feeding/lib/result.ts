export type CommercialIssue = { code: string; message: string; petId?: string; packageId?: string };
export type QuoteMetadata = { version: string; engineVersion: string; calculatedAt: string; inventoryAt: string | null; catalogRevision: string; assortment: "online" };
export type FeedingLine = { parentSku?: string; sku: string; name: string; presentation: string; href: string; quantity: number; price: number; role: string; note: string };
export type FeedingPackage = { id: string; name: string; ready: boolean; mixDailyGrams: number; complementDailyGrams: number; lines: FeedingLine[]; subtotal: number; discount?: number; iva: number; total: number; issues: string[]; commercialIssues?: CommercialIssue[]; notes: string[] };
export type FeedingResult = { id: string; name: string; review: string | null; rawDailyGrams: number | null; dailyGrams: number | null; meals: number | null; packages: FeedingPackage[] };
export type QuoteResponse = QuoteMetadata & { days: number; pets: FeedingResult[] };

export type HouseholdQuote = QuoteMetadata & {
  commercialIssues: CommercialIssue[];
  days: number;
  ready: boolean;
  issues: string[];
  lines: (FeedingLine & { petId?: string })[];
  portions: { id: string; name: string; packageName: string; mix: number; complement: number; notes: string[] }[];
  mixes: { name: string; required: number; remaining: number }[];
  packagingSavings: number;
  totals: import("@/features/checkout/types/order").OrderTotals;
};
