import { Button } from "@/components/button";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { formatCatalogPrice } from "@/features/catalog/lib/catalog-money";
import { orderTotals } from "@/features/checkout/lib/checkout";
import { ExperienceChoiceImage } from "@/features/experience/components/experience-choice-image";
import { useCart } from "../lib/cart-store";
import { useCartEdits } from "../lib/use-cart-edits";
import { CartItemRow } from "./cart-item-row";
import styles from "./cart-drawer.module.css";

export default function CartPreview({ onClose }: { onClose: () => void }) {
  const { items, ready, error } = useCart();
  const { hasEdits, handleItemEditing } = useCartEdits(items);
  const { subtotal, discount = 0 } = orderTotals(items, "", "");

  function handleViewCart(event: { preventDefault: () => void }) {
    if (hasEdits) {
      event.preventDefault();
      return;
    }
    onClose();
  }

  return (
    <>
      <div className={styles.body}>
        {!ready && <p role="status">Cargando carrito…</p>}
        {error && <p role="alert">{error}</p>}
        {ready && !error && items.length === 0 && (
          <div className={styles.empty}>
            <ExperienceChoiceImage experience="explore" />
            <p role="status">Tu carrito está vacío.</p>
            <Link href="/productos" className="text-link" onNavigate={onClose}>
              Explorar productos <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        )}
        {items.length > 0 && (
          <ul className={styles.items} role="list">
            {items.map((item) => (
              <CartItemRow key={item.sku} item={item} compact onEditingChange={handleItemEditing} onNavigate={onClose} />
            ))}
          </ul>
        )}
      </div>
      <div className={styles.footer}>
        {items.length > 0 && (
          <p className={styles.subtotal} aria-live="polite" aria-atomic="true">
            {discount ? "Subtotal con descuento" : "Subtotal de productos"} <strong>{formatCatalogPrice(subtotal - discount)}</strong>
          </p>
        )}
        {hasEdits && <p role="status">Actualizá las cantidades pendientes para continuar.</p>}
        <Button href="/carrito" aria-disabled={hasEdits} onNavigate={handleViewCart}>
          Ver carrito <ArrowRight aria-hidden="true" />
        </Button>
      </div>
    </>
  );
}
