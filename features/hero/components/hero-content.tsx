"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { SectionEyebrow } from "@/components/section-eyebrow";
import { useVisitPreference } from "@/features/experience/hooks/use-visit-preference";
import styles from "./hero.module.css";

export function HeroContent() {
  const visit = useVisitPreference();
  function handleGuide() { visit.choose("guided"); }
  function handleShop() { visit.choose("explore"); }

  return (
    <div className={styles.copy}>
      <SectionEyebrow label="Nutrición natural · Costa Rica" tone="light" />
      <h1 className={styles.heading}>Su biología <br />es <span>única.</span></h1>
      <p className={styles.description}>
        Elegí la alimentación de tu perro o gato con nuestra guía o explorá la tienda a tu ritmo.
      </p>
      <div className={styles.actions}>
        <a className={styles.guide} href="#experiencia-personalizada" onClick={handleGuide}>
          Visita guiada <ArrowRight aria-hidden="true" />
        </a>
        <Link href="/productos" prefetch={false} onClick={handleShop}>
          Explorar productos <ArrowUpRight aria-hidden="true" />
        </Link>
      </div>
      {visit.error && <p role="status">{visit.error}</p>}
    </div>
  );
}
