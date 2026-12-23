import { categoryFilterSlug, type CatalogCategory, type CatalogFilters, type CatalogSort } from "./browse-catalog";

type SearchParams = { get(name: string): string | null; getAll(name: string): string[] };

const SORTS: readonly CatalogSort[] = ["relevance", "name", "price-asc", "price-desc"];

function singleParam(params: SearchParams, name: string): string {
  return params.getAll(name).length === 1 ? params.get(name) ?? "" : "";
}

export function readCatalogFilters(
  params: SearchParams,
  categories: readonly CatalogCategory[],
  defaultCategoryId = categories.find((category) => categoryFilterSlug(category) === "deshidratados")?.id ?? "",
  favorites = false,
): CatalogFilters {
  const requested = params.getAll("categoria");
  const selected = categories.find((category) => requested.length
    ? requested.some((value) => value === category.id || value === categoryFilterSlug(category))
    : category.id === defaultCategoryId);
  const sort = singleParam(params, "orden");
  return {
    query: singleParam(params, "q").slice(0, 100),
    categoryIds: selected ? [selected.id] : [],
    inStockOnly: singleParam(params, "disponible") === "1",
    sort: SORTS.includes(sort as CatalogSort) ? sort as CatalogSort : favorites ? "recent" : "relevance",
  };
}

export function catalogFilterUrl(filters: CatalogFilters, categories: readonly CatalogCategory[], favorites = false): string {
  const params = new URLSearchParams();
  const query = filters.query.slice(0, 100);
  if (query) params.set("q", query);
  const selected = categories.find(({ id }) => filters.categoryIds.includes(id));
  // The bare catalog URL defaults to Deshidratados.
  params.set("categoria", selected ? categoryFilterSlug(selected) : "todas");
  if (filters.inStockOnly) params.set("disponible", "1");
  if ((favorites || filters.sort !== "relevance") && SORTS.includes(filters.sort)) params.set("orden", filters.sort);
  if (favorites) return `/favoritos?${params}`;
  return params.size ? `/productos?${params}` : "/productos";
}
