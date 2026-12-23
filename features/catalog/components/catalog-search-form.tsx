import { Input } from "@/components/input";
import type { ChangeEventHandler, FocusEventHandler, FormEventHandler, RefObject } from "react";
import { Search, X } from "lucide-react";
import formControl from "@/components/form-control.module.css";
import searchField from "@/components/search-field.module.css";
import type { CatalogCategory, CatalogFilters } from "../lib/browse-catalog";
import { catalogFilterUrl } from "../lib/catalog-filter-url";
import styles from "./catalog-page.module.css";

export function CatalogSearchForm({ base, filters, categories, inputRef, onChange, onBlur, onSubmit, onClear }: {
  base:string;
  filters: CatalogFilters;
  categories: CatalogCategory[];
  inputRef: RefObject<HTMLInputElement | null>;
  onChange: ChangeEventHandler<HTMLInputElement>;
  onBlur: FocusEventHandler<HTMLInputElement>;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onClear: () => void;
}) {
  const params = new URL(catalogFilterUrl(filters, categories, base==="/favoritos"), "https://dnature.invalid").searchParams;
  // Browser autofill can add __gCrUniqueid before hydration. Keep the native GET
  // form server-rendered and tolerate browser-managed attributes on these nodes.
  return (
    <form suppressHydrationWarning className={styles.searchForm} action={base} method="get" role="search" onSubmit={onSubmit}>
      <div className={`${formControl.control} ${styles.searchControl}`}>
        <Search className={`${styles.searchIcon} ${searchField.icon}`} size={22} aria-hidden="true" />
        <Input embedded suppressHydrationWarning ref={inputRef} id="catalog-search" name="q" type="search" className={searchField.input} value={filters.query} onChange={onChange} onBlur={onBlur} aria-label="Buscar productos" placeholder={base==="/favoritos"?"Buscar favoritos":"Producto, ingrediente o SKU"} maxLength={100} autoComplete="off" />
        {[...params].filter(([key]) => key !== "q").map(([key, value]) => <input suppressHydrationWarning key={`${key}-${value}`} type="hidden" name={key} value={value} />)}
        {filters.query && <button className={`${styles.clearSearch} ${searchField.action}`} type="button" onClick={onClear} aria-label="Limpiar búsqueda"><X size={20} aria-hidden="true" /><span>Limpiar</span></button>}
      </div>
    </form>
  );
}
