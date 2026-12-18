"use client";

import { Button } from "@/components/button";
import Link from "next/link";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import styles from "./product-detail.module.css";

export function ProductFailure({ reset }: { reset?: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleRetry() {
    startTransition(function refreshProduct() {
      if (reset) reset();
      else router.refresh();
    });
  }

  return <div className={styles.page}>
    <div className={styles.container}>
      <div className={styles.failure} role="alert">
        <h1>No pudimos cargar este producto</h1>
        <p>Intentá de nuevo en un momento o volvé al catálogo.</p>
        <Button type="button" onClick={handleRetry} disabled={pending}>{pending ? "Reintentando…" : "Reintentar"}</Button>
        <Link href="/productos">Volver al catálogo</Link>
      </div>
    </div>
  </div>;
}
