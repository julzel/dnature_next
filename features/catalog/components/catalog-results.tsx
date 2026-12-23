import { FavoritesList } from "@/features/favorites/favorites-list";
import { connection } from "next/server";
import { prepareCatalog } from "../lib/browse-catalog";
import { getBrowseCatalogProducts } from "../server/catalog";
import { CatalogBrowser } from "./catalog-browser";
import { CatalogRetry } from "./catalog-retry";
import styles from "./catalog-page.module.css";

export async function CatalogResults({favorites=false}:{favorites?:boolean}) {
  await connection();
  let catalog;
  try {
    catalog = await getBrowseCatalogProducts();
  } catch {
    return (
      <section className={styles.results} aria-label="Catálogo de productos">
        <div className={styles.resultsInner} role="alert">
          <h2>No pudimos cargar el catálogo</h2>
          <p>Intentá de nuevo en un momento.</p>
          <CatalogRetry />
        </div>
      </section>
    );
  }

  const prepared = prepareCatalog(catalog);
  if (favorites) return <FavoritesList {...prepared}/>;
  return <CatalogBrowser categories={prepared.categories} listings={prepared.listings} />;
}
