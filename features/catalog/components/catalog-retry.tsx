"use client";

import { Button } from "@/components/button";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import styles from "./catalog-page.module.css";

export function CatalogRetry() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleRetry() {
    startTransition(() => router.refresh());
  }

  return <Button variant="outline" className={styles.retry} type="button" onClick={handleRetry} disabled={pending}>{pending ? "Reintentando…" : "Reintentar"}</Button>;
}
