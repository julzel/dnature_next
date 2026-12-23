"use client";
import Link from "next/link";
import { Heart } from "lucide-react";
import { SectionEyebrow } from "@/components/section-eyebrow";
import { CatalogBrowser } from "@/features/catalog/components/catalog-browser";
import type { CatalogCategory, CatalogListing } from "@/features/catalog/lib/browse-catalog";
import { useFavorites, refresh } from "./store";
import styles from "./favorites.module.css";

export function FavoritesList({
  categories,
  listings,
}: {
  categories: CatalogCategory[];
  listings: CatalogListing[];
}) {
  const { ready, owner, items, notice } = useFavorites();
  const products = new Map(listings.map((product) => [product.sku, product]));
  const saved = items.flatMap((item) => products.get(item.parentSku) ?? []);
  return (
    <>
      <div className={`shell ${styles.intro}`}>
        <SectionEyebrow label="Mis productos" />
        <h1 tabIndex={-1} id="favorite-title">
          Mis favoritos
        </h1>
        {!ready ? (
          notice?.error ? (
            <button type="button" onClick={refresh}>
              Reintentar
            </button>
          ) : (
            <p role="status">Cargando favoritos…</p>
          )
        ) : saved.length ? (
          <>
            <p>
              {saved.length} {saved.length === 1 ? "producto guardado" : "productos guardados"}
            </p>
            {!owner && (
              <div>
                <h2>Guardá tus favoritos en todos tus dispositivos</h2>
                <p>
                  Por ahora, tus favoritos se guardan en este navegador. Al ingresar, se combinarán con los de tu
                  cuenta.
                </p>
                <Link href="/mi-dnature?favoritos=registro">Crear cuenta</Link>
                <Link href="/mi-dnature?favoritos=ingreso">Iniciar sesión</Link>
              </div>
            )}
          </>
        ) : (
          <>
            <Heart size={48} aria-hidden="true" />
            <h2>{items.length ? "Tus favoritos no están disponibles por ahora" : "Todavía no tenés favoritos"}</h2>
            <p>Tocá el corazón de los productos que te gustan para encontrarlos fácilmente después.</p>
            <Link href="/productos">Explorar productos →</Link>
          </>
        )}
      </div>
      {ready && saved.length > 0 && <CatalogBrowser favorites categories={categories} listings={saved} />}
    </>
  );
}
