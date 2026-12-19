import "server-only";
import { queryAvify } from "@/lib/server/avify-client";
import { IntegrationError } from "@/lib/server/integration-error";
import { integerInRange, invalidResponse, responseRecord, responseString } from "@/lib/server/integration-http";
import type { AvifyCategory, AvifyProduct, AvifyProductPage, AvifyProductQuery, AvifyVariant } from "../types/avify";

const PRODUCT_FIELDS = `
    products {
      id sku name slug status type price salePrice qty reserved onDemand description
      categories { id label parentId }
      children { id sku name status price salePrice qty reserved onDemand attributes { code value } }
    }
    pageSize totalCount`;

const STOCK_FIELDS = `
    products {
      id sku name qty reserved onDemand
      children { id sku name qty reserved onDemand }
    }
    pageSize totalCount`;

const PRODUCTS_QUERY = `query DnatureProducts($pageNum: Int, $pageSize: Int, $skus: [String], $locationId: Int) {
  products(pageNum: $pageNum, pageSize: $pageSize, skus: $skus, locationId: $locationId) {
    ${PRODUCT_FIELDS}
  }
}`;

export function locationId(override: number | null | undefined): number | null {
  if (override !== undefined) return override === null ? null : integerInRange(override, 1, 2_147_483_647, "locationId");
  const configured = process.env.AVIFY_LOCATION_ID?.trim();
  if (!configured) return null;
  const value = Number(configured);
  if (!/^\d+$/.test(configured) || !Number.isInteger(value) || value < 1 || value > 2_147_483_647) {
    throw new IntegrationError("Avify", "CONFIGURATION", "AVIFY_LOCATION_ID must be a positive GraphQL integer.");
  }
  return value;
}

function identifier(value: unknown, path: string): string {
  if (typeof value === "string" && value) return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return invalidResponse("Avify", path);
}

function text(value: unknown, path: string): string | null {
  return value == null ? null : responseString(value, "Avify", path);
}

function number(value: unknown, path: string): number | null {
  if (value == null) return null;
  if (typeof value !== "number" || !Number.isFinite(value)) invalidResponse("Avify", path);
  return value;
}

function variant(value: unknown, path: string): AvifyVariant {
  const item = responseRecord(value, "Avify", path);
  if (item.onDemand != null && typeof item.onDemand !== "boolean") invalidResponse("Avify", path);
  if (item.attributes != null && !Array.isArray(item.attributes)) invalidResponse("Avify", path);
  return {
    id: identifier(item.id, `${path}.id`),
    sku: responseString(item.sku, "Avify", `${path}.sku`),
    name: responseString(item.name, "Avify", `${path}.name`),
    status: text(item.status, `${path}.status`),
    price: number(item.price, `${path}.price`),
    salePrice: number(item.salePrice, `${path}.salePrice`),
    qty: number(item.qty, `${path}.qty`),
    reserved: number(item.reserved, `${path}.reserved`),
    onDemand: item.onDemand === true,
    attributes: ((item.attributes ?? []) as unknown[]).map(raw => {
      const attr = responseRecord(raw, "Avify", path);
      return { code: responseString(attr.code, "Avify", path), value: typeof attr.value === "number" ? String(attr.value) : responseString(attr.value, "Avify", path) };
    }),
  };
}

function category(value: unknown, path: string): AvifyCategory {
  const item = responseRecord(value, "Avify", path);
  return { id: identifier(item.id, `${path}.id`), label: responseString(item.label, "Avify", `${path}.label`), parentId: item.parentId == null ? null : identifier(item.parentId, `${path}.parentId`) };
}

function product(value: unknown, index: number): AvifyProduct {
  const path = `products[${index}]`;
  const item = responseRecord(value, "Avify", path);
  if (item.categories != null && !Array.isArray(item.categories)) invalidResponse("Avify", `${path}.categories`);
  if (item.children != null && !Array.isArray(item.children)) invalidResponse("Avify", `${path}.children`);
  return {
    ...variant(item, path),
    slug: text(item.slug, `${path}.slug`),
    type: text(item.type, `${path}.type`),
    description: text(item.description, `${path}.description`),
    categories: ((item.categories ?? []) as unknown[]).map((value, i) => category(value, `${path}.categories[${i}]`)),
    children: ((item.children ?? []) as unknown[]).map((value, i) => variant(value, `${path}.children[${i}]`)),
  };
}

export async function checkAvifyConnection(): Promise<void> {
  const data = await queryAvify("query DnatureConnection { apiTest }");
  responseString(data.apiTest, "Avify", "apiTest");
}

export async function getAvifyProducts(options: AvifyProductQuery = {}): Promise<AvifyProductPage> {
  const page = integerInRange(options.page ?? 1, 1, 2_147_483_647, "page");
  const pageSize = integerInRange(options.pageSize ?? 24, 1, 100, "pageSize");
  if (options.skus && (options.skus.length === 0 || options.skus.length > 100 || options.skus.some((sku) => typeof sku !== "string" || !sku.trim() || sku.length > 200))) {
    throw new RangeError("skus must contain between 1 and 100 nonempty SKU strings of at most 200 characters.");
  }
  const data = await queryAvify(PRODUCTS_QUERY, {
    pageNum: page, pageSize, locationId: locationId(options.locationId),
    ...(options.skus ? { skus: [...new Set(options.skus)] } : {}),
  });
  return parseProductPage(data.products, page);
}

function parseProductPage(value: unknown, page: number): AvifyProductPage {
  const result = responseRecord(value, "Avify", "products");
  if (!Array.isArray(result.products)) invalidResponse("Avify", "products.products");
  if (!Number.isSafeInteger(result.totalCount) || (result.totalCount as number) < 0) invalidResponse("Avify", "products.totalCount");
  if (!Number.isSafeInteger(result.pageSize) || (result.pageSize as number) < 1) invalidResponse("Avify", "products.pageSize");
  return { products: result.products.map(product), page, pageSize: result.pageSize as number, totalCount: result.totalCount as number };
}

export type InventoryPage = { scope: "catalog" | "stock"; page: number };

/** Pair global prices and local stock without assuming their pages contain the same SKUs. */
export async function getInventoryPages(requests: InventoryPage[], location: number | null, pageSize: number) {
  if (location === null) {
    const [request] = requests;
    return [{ ...request, ...await getAvifyProducts({ page: request.page, pageSize, locationId: null }) }];
  }
  const fields = requests.map(({ scope, page }) => {
    const local = scope === "stock";
    const number = integerInRange(page, 1, 2_147_483_647, "page");
    return `${scope}${number}: products(pageNum: ${number}, pageSize: $pageSize${local ? ", locationId: $locationId" : ""}) {
      ${local ? STOCK_FIELDS : PRODUCT_FIELDS}
    }`;
  });
  const withStock = requests.some(request => request.scope === "stock");
  const query = `query DnatureInventory($pageSize: Int${withStock ? ", $locationId: Int" : ""}) { ${fields.join("\n")} }`;
  const data = await queryAvify(query, { pageSize, ...(withStock ? { locationId: location } : {}) });
  return requests.map(({ scope, page }) => ({ scope, ...parseProductPage(data[scope + page], page) }));
}
