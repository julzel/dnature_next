import { test } from "node:test";
import assert from "node:assert/strict";
import { combine, favoritesSchema } from "../../model";
import { readCatalogFilters, catalogFilterUrl } from "@/features/catalog/lib/catalog-filter-url";

test("merge retains the latest save per parent and sorts newest first", () => {
  const old = { parentSku: "A", savedAt: "2026-01-01T00:00:00.000Z" };
  const next = { ...old, savedAt: "2026-03-01T00:00:00.000Z" };
  const other = { ...old, parentSku: "B" };
  assert.deepEqual(combine([next], [old, other]), [next, other]);
  assert.equal(favoritesSchema.safeParse([{}]).success, false);
});

test("favorite sorting and filters stay on the private route", () => {
  const filters = readCatalogFilters(new URLSearchParams(), [], "", true);
  assert.equal(filters.sort, "recent");
  const url = new URL(catalogFilterUrl({ ...filters, sort: "relevance" }, [], true), "https://example.test");
  assert.equal(url.pathname, "/favoritos");
  assert.equal(readCatalogFilters(url.searchParams, [], "", true).sort, "relevance");
});
