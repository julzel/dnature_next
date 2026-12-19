import { loadEnvConfig } from "@next/env";
import { engineVersion } from "@dnature/feeding-engine/version";
import { productSchema } from "@dnature/feeding-engine/avify";
import source from "@dnature/feeding-engine/catalog-source";
import { onlineBindings, onlineLocationId, prepareProducts, reconcileCatalog, verifiedOnlineRow } from "@dnature/feeding-engine/catalog";
import { loadAvifyCatalog, loadPublishedProductContent } from "../server/catalog";
import { locationId } from "../server/avify";
import { productOptions } from "../lib/product-offer";
import { joinProducts } from "../lib/join-products";

loadEnvConfig(process.cwd());
const json = process.argv.includes("--json");

async function audit() {
  const location = locationId(undefined);
  if (location !== onlineLocationId) throw new Error("Configure the approved online Avify location.");
  const [inventory, { entries, assets }] = await Promise.all([loadAvifyCatalog(), loadPublishedProductContent()]);
  const products = new Map(inventory.map(p => [p.sku, p]));
  const published = new Map(entries.map(e => [e.fields.avifySku, e.fields]));
  const joined = joinProducts(inventory, entries, assets);
  const references = prepareProducts(source.records);
  const auto = reconcileCatalog(references, inventory.map(p => productSchema.parse(p)), {});
  const rows = references.map(row => {
    const binding = onlineBindings.find(b => b.row === row.row);
    const match = auto.rows.find(r => r.catalog.row === row.row);
    const sku = binding?.sku ?? match?.avify?.sku ?? undefined;
    const product = sku && products.get(sku);
    const identity = !match ? row.editorial : !binding ? match.status === "matched" ? "unverified" : match.status
      : !product ? "missing_sku" : verifiedOnlineRow(product)?.row !== row.row ? "identity_changed" : "verified";
    const offers = product ? productOptions(product).map(o => ({
      sku:o.sku, presentation:o.name, price:o.price, available:o.quantityAvailable,
      status:o.inStock ? "available" : o.price === null ? "invalid_price" : o.quantityAvailable === null ? "unknown_stock" : "out_of_stock",
    })) : [];
    const publication = !!sku && published.has(sku);
    const status = identity !== "verified" ? identity : !publication ? "unpublished"
      : !offers.length ? "inactive" : offers.some(o => o.status === "available") ? "ready" : "no_usable_offer";
    return { row:row.row, name:row.name, presentation:row.presentation, sku, identity, published:publication, status, offers,
      candidates: identity === "review" ? match?.candidates.map(c => c.product.name) : undefined };
  });
  const counts: Record<string,number> = {};
  for (const row of rows) counts[row.status] = (counts[row.status] ?? 0) + 1;
  const missingInventory = entries.filter(e => !products.has(e.fields.avifySku ?? "")).map(e => e.fields.productName);
  const missingBinding = joined.filter(p => !p.reference).map(p => p.commerce.name);
  const report = { checkedAt:new Date().toISOString(), engineVersion, sourceHash:source.sha256, location,
    published:entries.length, joined:joined.length, automatic: auto.summary, counts, missingInventory, missingBinding, rows };
  if (json) console.log(JSON.stringify(report));
  else {
    console.log({ ...report, rows: rows.length });
    console.table(rows.filter(r => r.status !== "ready").map(({row,name,status,published}) => ({row,name,status,published})));
  }
  if (counts.missing_sku || counts.identity_changed) process.exitCode = 1;
}

audit().catch(() => {
  console.error(json ? JSON.stringify({error:"CATALOG_AUDIT_FAILED"}) : "Audit failed. Check location, credentials, upstream responses and duplicate SKUs.");
  process.exitCode = 1;
});
