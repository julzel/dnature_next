import { Button } from "@/components/button";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { SectionEyebrow } from "@/components/section-eyebrow";
import { ExperienceChoiceImage } from "@/features/experience/components/experience-choice-image";
import styles from "./cart.module.css";

export function EmptyCart() {
  return <div className={styles.empty}>
    <div className={styles.intro}>
      <SectionEyebrow label="Tu selección" />
      <h1>Tu carrito está vacío.</h1>
      <p>Explorá las recetas, complementos y deshidratados o contanos sobre tu mascota para que te acompañemos a elegir.</p>
      <Button href="/productos" prefetch={false}>Explorar productos <ArrowRight aria-hidden="true" /></Button>
      <Link href="/#experiencia-personalizada" className="text-link">Empezar la visita guiada <ArrowUpRight aria-hidden="true" /></Link>
    </div>
    <ExperienceChoiceImage experience="explore" />
  </div>;
}
