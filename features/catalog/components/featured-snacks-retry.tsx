"use client";

import { Button } from "@/components/button";
import { useTransition } from "react";
import { useRouter } from "next/navigation";

export function FeaturedSnacksRetry() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleRetry() {
    startTransition(() => router.refresh());
  }

  return <Button variant="outline" type="button" onClick={handleRetry} disabled={pending}>
    {pending ? "Reintentando…" : "Reintentar"}
  </Button>;
}
