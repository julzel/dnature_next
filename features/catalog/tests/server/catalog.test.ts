import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import type { ContentfulAsset, ContentfulEntry, ProductContentFields } from "@/features/content/types/contentful";
import { joinProducts } from "../../lib/join-products";
import { loadAvifyCatalog, loadAvifyProductsBySkus, loadPublishedProductContent } from "../../server/catalog";
import type { AvifyProduct } from "../../types/avify";

const originalEnvironment = { ...process.env };
beforeEach(() => {
  process.env.AVIFY_GRAPHQL_URL = "https://api.avify.com/graphql";
  process.env.AVIFY_API_KEY = "test-avify-secret";
  process.env.CONTENTFUL_SPACE_ID = "test-space";
  process.env.CONTENTFUL_DELIVERY_API_KEY = "test-delivery-secret";
});
afterEach(() => { process.env = { ...originalEnvironment }; });

const commerce: AvifyProduct = {
  id: "1", sku: "PARENT-1", name: "Avify name", status: "active", price: 1200,
  salePrice: null, qty: 5, slug: "avify-slug", type: "variable", description: null,
  categories: [{ id: "2", label: "Proteínas", parentId: null }],
  children: [{ id: "3", sku: "CHILD-1", name: "Small", status: "active", price: 600, salePrice: null, qty: 3 }],
};
const asset: ContentfulAsset = {
  sys: { id: "image-1", type: "Asset" },
  fields: { title: "Product image", file: { url: "//images.ctfassets.net/image-1", fileName: "product.jpg", contentType: "image/jpeg" } },
};
const content: ContentfulEntry<ProductContentFields> = {
  sys: { id: "entry-1", type: "Entry", contentType: { sys: { type: "Link", linkType: "ContentType", id: "product" } } },
  fields: { avifySku: "PARENT-1", productName: "Editorial name", description: "Editorial description", image: [{ sys: { id: "image-1", type: "Link", linkType: "Asset" } }] },
};

test("joins only exact parent SKUs while preserving commerce and resolving published images", () => {
  const result = joinProducts(
    [commerce, { ...commerce, id: "4", sku: "UNMATCHED" }],
    [content, { ...content, sys: { ...content.sys, id: "entry-2" }, fields: { avifySku: "CHILD-1" } }],
    [asset],
  );
  assert.equal(result.length, 1);
  assert.equal(result[0].sku, "PARENT-1");
  assert.equal(result[0].commerce.price, 1200);
  assert.equal(result[0].commerce.children[0].sku, "CHILD-1");
  assert.equal(result[0].editorial.fields.productName, "Editorial name");
  assert.deepEqual(result[0].editorial.images, [asset]);
});

test("missing or unpublished image assets are omitted; duplicate SKU mappings fail", () => {
  assert.deepEqual(joinProducts([commerce], [content], [])[0].editorial.images, []);
  assert.deepEqual(joinProducts([commerce], [{ ...content, fields: {} }], [asset]), []);
  assert.throws(() => joinProducts([commerce], [content, { ...content, sys: { ...content.sys, id: "another" } }], [asset]), { code: "INVALID_RESPONSE" });
  assert.throws(() => joinProducts([commerce, commerce], [content], [asset]), { code: "INVALID_RESPONSE" });
});

test("concurrent cart and quote lookups share only in-flight inventory and recover after throttling", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response("", { status: 429, headers: { "Retry-After": "12" } }));
  const both = await Promise.allSettled([loadAvifyProductsBySkus([commerce.sku]), loadAvifyCatalog()]);
  assert.deepEqual(both.map((result) => result.status), ["rejected", "rejected"]);
  assert.equal(fetch.mock.callCount(), 1);
  fetch.mock.mockImplementation(async () => Response.json({ data: { products: { products: [commerce], pageSize: 100, totalCount: 1 } } }));
  const [cart, quote] = await Promise.all([loadAvifyProductsBySkus([commerce.sku]), loadAvifyCatalog()]);
  assert.deepEqual(cart, quote);
  assert.equal(fetch.mock.callCount(), 2);
  await loadAvifyCatalog();
  assert.equal(fetch.mock.callCount(), 3);
});

test("loads every Avify page and rejects an incomplete catalog", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async (_url: URL, init: RequestInit) => {
    const pageNum = JSON.parse(init.body as string).variables.pageNum;
    return Response.json({ data: { products: { products: pageNum === 1 ? Array.from({ length: 100 }, (_, index) => ({ ...commerce, children: [], id: String(index), sku: `P-${index}` })) : [commerce], pageSize: 100, totalCount: 101 } } });
  });
  const products = await loadAvifyCatalog();
  assert.equal(products.length, 101);
  assert.equal(fetch.mock.callCount(), 2);
  fetch.mock.mockImplementation(async (_url: URL, init: RequestInit) => {
    const pageNum = JSON.parse(init.body as string).variables.pageNum;
    return Response.json({ data: { products: { products: pageNum === 1 ? [commerce] : [], pageSize: 100, totalCount: 101 } } });
  });
  await assert.rejects(loadAvifyCatalog(), { code: "INVALID_RESPONSE" });
});

test("rejects a partial final page", async (t) => {
  t.mock.method(globalThis, "fetch", async (_url: URL, init: RequestInit) => {
    const pageNum = JSON.parse(init.body as string).variables.pageNum;
    const products = pageNum === 1
      ? Array.from({ length: 100 }, (_, index) => ({ ...commerce, children: [], id: String(index), sku: `P-${index}` }))
      : [commerce];
    return Response.json({ data: { products: { products, pageSize: 100, totalCount: 102 } } });
  });
  await assert.rejects(loadAvifyCatalog(), { code: "INVALID_RESPONSE" });
});

test("cart and checkout SKU lookup finds later-page products when Avify ignores SKU filters", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async (_url: URL, init: RequestInit) => {
    const variables = JSON.parse(init.body as string).variables;
    assert.equal(variables.skus, undefined);
    const products = variables.pageNum === 3 ? [commerce]
      : Array.from({ length: 100 }, (_, index) => ({ ...commerce, children: [], sku: `P-${variables.pageNum}-${index}` }));
    return Response.json({ data: { products: { products, pageSize: 100, totalCount: 201 } } });
  });
  const selected = await loadAvifyProductsBySkus(["PARENT-1", "P-1-0"]);
  assert.deepEqual(selected.map((product) => product.sku), ["P-1-0", "PARENT-1"]);
  assert.equal(fetch.mock.callCount(), 3);
  assert.deepEqual(await loadAvifyProductsBySkus(["MISSING"]), []);
  const calls = fetch.mock.callCount();
  for (const skus of [[], [""], ["x".repeat(201)]]) await assert.rejects(loadAvifyProductsBySkus(skus), RangeError);
  assert.equal(fetch.mock.callCount(), calls);
});

test("loads published Contentful entries and their linked assets in one collection read", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async (url: URL) => {
    assert.equal(url.searchParams.get("content_type"), "product");
    assert.equal(url.searchParams.get("limit"), "1000");
    assert.equal(url.searchParams.get("include"), "1");
    return Response.json({ items: [content], total: 1, skip: 0, limit: 1000, includes: { Asset: [asset] } });
  });
  const published = await loadPublishedProductContent();
  assert.deepEqual(published.entries, [content]);
  assert.deepEqual(published.assets, [asset]);
  assert.equal(fetch.mock.callCount(), 1);
});

test("loads all Contentful pages and rejects a missing later page", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async (url: URL) => {
    const skip = Number(url.searchParams.get("skip"));
    const items = skip === 0
      ? Array.from({ length: 1000 }, (_, index) => ({ ...content, sys: { ...content.sys, id: `entry-${index}` } }))
      : [content];
    return Response.json({ items, total: 1001, skip, limit: 1000 });
  });
  assert.equal((await loadPublishedProductContent()).entries.length, 1001);
  assert.equal(fetch.mock.callCount(), 2);
  fetch.mock.mockImplementation(async (url: URL) => {
    const skip = Number(url.searchParams.get("skip"));
    return Response.json({ items: skip === 0 ? Array.from({ length: 1000 }, () => content) : [], total: 1001, skip, limit: 1000 });
  });
  await assert.rejects(loadPublishedProductContent(), { code: "INVALID_RESPONSE" });
});

test("global status and prices are joined to local reservations without global stock fallback", async t => {
  process.env.AVIFY_LOCATION_ID = "1815";
  const other = { ...commerce.children[0], sku: "absent" };
  t.mock.method(globalThis,"fetch",async (_url:URL,init:RequestInit) => {
    const { query, variables } = JSON.parse(init.body as string);
    assert.equal(variables.locationId,1815);
    assert.match(query,/stock1: products\(pageNum: 1, pageSize: \$pageSize, locationId: \$locationId\)/);
    assert.match(query,/catalog1: products\(pageNum: 1, pageSize: \$pageSize\)/);
    const local = { ...commerce, status:"inactive",children:[{...commerce.children[0],price:20,qty:9,reserved:4}] };
    const global = { ...commerce, children:[...commerce.children, other] };
    return Response.json({data:{
      catalog1:{products:[global],pageSize:100,totalCount:1},
      stock1:{products:[local],pageSize:100,totalCount:1},
    }});
  });
  const [product] = await loadAvifyCatalog();
  assert.equal(product.status,"active");
  const {productOptions} = await import("../../lib/product-offer");
  const [available, unknown] = productOptions(product);
  assert.equal(available.price,600);
  assert.equal(available.quantityAvailable,5);
  assert.equal(unknown.quantityAvailable,null);
  assert.equal(unknown.inStock,false);
});

test("batches independent global and location pages and rejects missing aliases", async t => {
  process.env.AVIFY_LOCATION_ID = "1815";
  const page = (start:number, totalCount:number) => ({ pageSize:100, totalCount,
    products:Array.from({length:Math.min(100,totalCount-start)},(_,i)=>({
      ...commerce, children:[], sku:"product-"+(start+i),qty:1,
    })),
  });
  let partial = false;
  let stockTotal = 105;
  const fetch = t.mock.method(globalThis,"fetch",async (_url:URL,init:RequestInit) => {
    const {query} = JSON.parse(init.body as string);
    const first = query.includes("catalog1:") ? {catalog1:page(0,201),stock1:page(0,stockTotal)} : {};
    if (!query.includes("catalog2:")) return Response.json({data:first});
    for (const key of ["catalog2:", "catalog3:", "stock2:"]) assert.ok(query.includes(key));
    assert.doesNotMatch(query,/stock3:/);
    return Response.json({data:{...first,catalog2:page(100,201),catalog3:page(200,201),stock2:partial?null:page(100,stockTotal)}});
  });
  const products = await loadAvifyCatalog();
  assert.equal(fetch.mock.callCount(),2);
  assert.equal(products[104].qty,1);
  assert.equal(products[105].qty,null);
  partial = true;
  await assert.rejects(loadAvifyCatalog(),{code:"INVALID_RESPONSE"});
  assert.equal(fetch.mock.callCount(),3);
  partial = false;
  stockTotal = 100;
  assert.equal((await loadAvifyCatalog())[104].qty,null);
  assert.equal(fetch.mock.callCount(),4);
});

test("short rate limits retry reads twice and never release a partial snapshot",async t => {
  const fetch = t.mock.method(globalThis,"fetch",async () =>
    new Response("",{status:429,headers:{"Retry-After":"0"}}));
  await assert.rejects(loadAvifyCatalog(),{status:429});
  assert.equal(fetch.mock.callCount(),3);
  fetch.mock.mockImplementation(async () => Response.json({data:{products:{products:[commerce],pageSize:100,totalCount:1}}}));
  assert.equal((await loadAvifyCatalog()).length,1);
});
