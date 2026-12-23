import { Button } from "@/components/button";
import type { ChangeEventHandler } from "react";
import { categoryStyle, type CatalogCategory, type CatalogFilters } from "../lib/browse-catalog";
import styles from "./catalog-page.module.css";

export function CatalogFiltersPanel({ base, categories, filters, counts, availableCount, onChange }: {
  categories: CatalogCategory[];
  base:string;
  filters: CatalogFilters;
  counts: Record<string, number>;
  availableCount: number;
  onChange: ChangeEventHandler<HTMLFormElement>;
}) {
  return (
    <form action={base} method="get" onChange={onChange} className={styles.filterForm}>
      <input type="hidden" name="q" value={filters.query} />
      <input type="hidden" name="orden" value={filters.sort} />
      <fieldset>
        <legend>Categorías</legend>
        {categories.map((category) => <label key={category.id} className={styles.categoryFilter} style={categoryStyle(category)}>
          <input type="radio" name="categoria" value={category.id} checked={filters.categoryIds.includes(category.id)} readOnly />
          <span>{category.label}</span><span className={styles.facetCount}>{counts[category.id] ?? 0}</span>
        </label>)}
        <label className={styles.categoryFilter}>
          <input type="radio" name="categoria" value="todas" checked={!filters.categoryIds.length} readOnly />
          <span>Todas las categorías</span>
        </label>
      </fieldset>
      <fieldset>
        <legend>Disponibilidad</legend>
        <label className={styles.stockFilter}><input type="checkbox" name="disponible" value="1" checked={filters.inStockOnly} readOnly /><span>Solo disponibles</span><span className={styles.facetCount}>{availableCount}</span></label>
      </fieldset>
      <noscript><Button variant="outline" className={styles.retry} type="submit">Aplicar filtros</Button></noscript>
    </form>
  );
}
