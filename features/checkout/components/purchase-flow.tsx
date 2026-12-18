"use client";
import Link from "next/link";
import { PurchaseProgress } from "@/features/checkout/components/purchase-progress";
import { useState } from "react";
import { ArrowLeft, FlaskConical } from "lucide-react";
import { useCart } from "@/features/cart/lib/cart-store";

import type { Address } from "@/features/orders/model";
import { LineItems } from "@/features/orders/components/line-items";
import { CheckoutForm } from "./checkout-form";
import styles from "@/features/orders/components/commerce.module.css";

export type PurchaseOptions = {
  mode: string;
  owner?: string;
  card: boolean;
  saved: Address[];
  contact?: { name: string; phone: string };
};
export function PurchaseFlow(options: PurchaseOptions) {
  const cart = useCart();
  const [step, setStep] = useState<"cart" | "details" | "review">("details");
  if (cart.error) return <p role="alert">{cart.error}</p>;
  if (!cart.ready) return <p role="status">Cargando tu selección…</p>;
  if (options.owner !== cart.owner)
    return (
      <p role="alert">
        Tu sesión cambió. <Link href="/carrito">Volvé al carrito</Link> para revisar tu selección.
      </p>
    );
  if (!cart.items.length)
    return (
      <p>
        Tu carrito está vacío. <Link href="/carrito">Revisar el carrito</Link> o{" "}
        <Link href="/productos">explorar productos</Link>.
      </p>
    );
  return (
    <div className={styles.stack}>
      {options.mode !== "live" && (
        <p className={styles.badge}>
          <FlaskConical aria-hidden="true" />
          Entorno de prueba · No se harán cobros ni envíos reales.
        </p>
      )}
      <PurchaseProgress step={step === "review" ? "review" : "details"} />
      <div className={styles.grid}>
        <section className={styles.stack}>
          {!options.contact && step === "details" && (
            <p>
              Comprá como invitado o <Link href="/mi-dnature">iniciá sesión</Link> para guardar tu pedido.
            </p>
          )}
          <CheckoutForm
            items={cart.items}
            contact={options.contact}
            purchase={options}
            blocked={false}
            onStepChange={setStep}
          />
        </section>
        <aside className={styles.aside}>
          <h2>Tu selección</h2>
          <LineItems items={cart.items} />
          <div className={styles.actions}>
            <Link href="/carrito">
              <ArrowLeft size={18} aria-hidden="true" /> Editar carrito
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
