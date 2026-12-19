import { CalendarDays, MessageCircle } from "lucide-react";
import type { SavedFeedingPlan } from "../lib/saved-feeding-plans";
import { FeedingPackageComparison } from "./feeding-package-comparison";
import styles from "./feeding-results.module.css";

export function FeedingPackageSection({ plan, savedDate }: { plan: SavedFeedingPlan; savedDate?: string }) {
  const { result, days } = plan;
  return <section className={savedDate ? `${styles.results} ${styles.comparison}` : styles.comparison} aria-label={`Paquetes para ${result.name}`}>
    {savedDate ? <p className={styles.priceNote}>Propuesta del {savedDate} · {days} días. Incluye IVA del 13%. Verificamos precios y existencias al agregar al carrito. Envío aparte.</p> : <>
      <header className={styles.comparisonHeader}>
        <div><p className={styles.overline}>Elegí cómo acompañar su rutina</p><h2>Una misma porción.<br /><span>Cuatro posibilidades.</span></h2></div>
        <div className={styles.periodInfo}><p><CalendarDays size={20} aria-hidden="true" /><strong>Para {days} días</strong></p><p>Las cantidades están calculadas para {result.name}. Compará qué suma cada propuesta.</p></div>
      </header>
      <p className={styles.priceNote}>Precios con IVA del 13%. Envío aparte. Los paquetes por completar muestran únicamente el monto parcial cotizado.</p>
    </>}
    <FeedingPackageComparison plan={plan} savedDate={savedDate} />
    {!savedDate && <p className={styles.orderNote}><MessageCircle size={20} aria-hidden="true" /><span>Podés agregar un paquete completo al carrito o consultar por WhatsApp. Confirmamos existencias y entrega antes de comprar.</span></p>}
    <p className={styles.guidance}>La porción es orientativa. El sobrante de los envases no aumenta su ración; huevos, snacks y suplementos tienen pautas propias. Encontralas en los detalles de cada paquete.</p>
  </section>;
}
