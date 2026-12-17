import { Suspense } from "react";
import { pageMetadata } from "@/lib/seo/metadata";
import { Header } from "@/features/header/components/header";
import { Account } from "@/features/account/components/account";

export const metadata = pageMetadata({
  path: "/mi-dnature",
  title: "Mi DNAture",
  description: "Administrá tu perfil, la historia de tus mascotas y sus planes de alimentación.",
  indexable: false,
});

export default function CustomerPage() {
  return <>
    <a className="skip-link" href="#contenido">Saltar al contenido</a>
    <Header solid />
    <main id="contenido">
      <Suspense fallback={<p role="status" className="section-space shell">Preparando Mi DNAture…</p>}>
        <Account />
      </Suspense>
    </main>
  </>;
}
