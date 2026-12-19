import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { formatCatalogPrice } from "@/features/catalog/lib/catalog-money";
import { OrderTotals } from "@/features/checkout/components/order-totals";
import type { HouseholdRequest } from "../lib/intake";
import type { HouseholdQuote } from "../lib/result";
import { PackageCart } from "./package-cart";
import styles from "./household.module.css";

export function HouseholdSummary({ quote, request }: { quote: HouseholdQuote; request: HouseholdRequest }) {
  const { totals, portions, days, packagingSavings, mixes } = quote;
  return <div className={styles.summary}>
    <div>
      <h3>Compra para {portions.length} mascotas · {days} días</h3>
      <p role="status">Total con IVA y sin envío <strong>{formatCatalogPrice(totals.total)}</strong></p>
      {packagingSavings > 0 && <p className={styles.savings}>Ahorrás {formatCatalogPrice(packagingSavings)} en productos antes de descuentos e IVA al compartir envases.</p>}
      <ul className={styles.portions}>{portions.map(({ id, name, packageName, mix, complement, notes }) =>
        <li key={id}>
          <strong>{name} · {packageName}</strong>
          <p>{mix} g de mezcla{complement > 0 && ` + ${complement} g de complemento`} al día</p>
          <details><summary>Ver pautas de {name} <ChevronDown size={16} aria-hidden="true" /></summary>
            <ul>{notes.map(note => <li key={note}>{note}</li>)}</ul>
          </details>
        </li>)}</ul>
      <details>
        <summary>Ver productos y cantidades de la compra <ChevronDown size={16} aria-hidden="true" /></summary>
        <ul className={styles.products}>{quote.lines.map((line, index) =>
          <li key={`${line.sku}-${index}`}><span><Link href={line.href}>{line.name}</Link> · {line.quantity} × {line.presentation}</span>
            <strong>{formatCatalogPrice(line.price * line.quantity)}</strong></li>)}</ul>
      </details>
      {mixes.length > 0 && <details>
        <summary>Mezclas compartidas y sobrantes <ChevronDown size={16} aria-hidden="true" /></summary>
        <ul>{mixes.map(({ name, required, remaining }) =>
          <li key={name}>{name} · {required} g para servir · {remaining} g de sobrante</li>)}</ul>
        <p>Usá cada envase en un máximo de tres días desde que lo abrís. El sobrante no aumenta las porciones.</p>
      </details>}
    </div>
    <div>
      <OrderTotals totals={totals} deliveryLabel="Por calcular" />
      <p>Esta compra incluye los paquetes elegidos. No hace falta agregarlos por separado. El descuento se calcula una sola vez sobre el carrito completo.</p>
      <PackageCart pack={quote} request={request} />
    </div>
  </div>;
}
