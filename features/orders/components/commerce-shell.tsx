import { Suspense, type ReactNode } from "react";
import { Header } from "@/features/header/components/header";
import { Footer } from "@/features/footer/components/footer";
import { SectionEyebrow } from "@/components/section-eyebrow";
import styles from "./commerce.module.css";

export function CommerceShell({
  children,
  title,
  label,
}: {
  children: ReactNode;
  title: string;
  label: string;
}) {
  return (
    <>
      <a className="skip-link" href="#contenido">
        Saltar al contenido
      </a>
      <Header solid />
      <main id="contenido" className={styles.page}>
        <div className={styles.inner}>
          <SectionEyebrow label={label} />
          <h1>{title}</h1>
          <Suspense fallback={<p role="status">Cargando los detalles…</p>}>{children}</Suspense>
        </div>
      </main>
      <Footer />
    </>
  );
}
