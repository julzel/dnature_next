import { Header } from "@/features/header/components/header";
import { Footer } from "@/features/footer/components/footer";
import { Suspense } from "react";
import { CatalogResults } from "@/features/catalog/components/catalog-results";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata = pageMetadata({
  path: "/favoritos",
  title: "Mis favoritos",
  description: "Revisá tus productos favoritos de DNAture.",
  indexable: false,
});

export default function FavoritesPage() {
  return (
    <>
      <a className="skip-link" href="#contenido">
        Saltar al contenido
      </a>
      <Header solid />
      <main id="contenido">
        <Suspense
          fallback={
            <p role="status" className="section-space shell">
              Cargando favoritos…
            </p>
          }
        >
          <CatalogResults favorites />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
