// Loaded only by the Playwright webServer. Keep tests independent of inventory,
// API rate limits and store credentials. The live app never imports this file.
if (process.env.ACCOUNT_TEST_DB !== "1" || process.env.COMMERCE_MODE !== "simulate")
  throw new Error("Test server only");
const originalFetch = globalThis.fetch;
const sku = "ee8c6a1a-497e-4f1f-ab58-ca1488ec5887";
const name = "Oreja de res sin pelo deshidratada";
const slug = "oreja-de-res-sin-pelo-deshidratada";
const product = {
  id: "1",
  sku,
  name,
  slug,
  status: "active",
  price: 800,
  salePrice: null,
  qty: 5,
  type: "variable",
  description: null,
  categories: [{ id: "2", label: "Deshidratados", parentId: null }],
  children: [
    { id: "3", sku: "TEST-S", name: "Pequeño", status: "active", price: 800, salePrice: null, qty: 5 },
  ],
};
const entry = {
  sys: { id: "fixture", type: "Entry", contentType: { sys: { id: "product" } } },
  fields: { avifySku: sku, productName: name, urlSlug: slug },
};
globalThis.fetch = async function catalogFetch(input, options) {
  const address = String(input?.url ?? input);
  if (address === "https://catalog.invalid/graphql") {
    if (!String(options?.body).includes("query DnatureProducts")) return new Response(null, { status: 400 });
    return Response.json({ data: { products: { totalCount: 1, pageSize: 100, products: [product] } } });
  }
  if (address.startsWith("https://cdn.contentful.com/spaces/test-commerce/")) {
    return Response.json({ total: 1, limit: 1000, skip: 0, items: [entry] });
  }
  return originalFetch(input, options);
};
