"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CheckoutForm } from "@/features/checkout/components/checkout-form";
import { mergeGuestCart, clearCart, useCart } from "../lib/cart-store";
import { EmptyCart } from "./empty-cart";
import { CartItemRow } from "./cart-item-row";
import { CartProgress, type CartStep } from "./cart-progress";
import { CartSummary } from "./cart-summary";
import styles from "./cart.module.css";

export function CartContent({
  contact,
  profileError,
  transactional,
}: {
  transactional?: boolean;
  contact?: { name: string; phone: string };
  profileError?: boolean;
}) {
  const cart = useCart();
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const [notice, setNotice] = useState("");
  function handleMerge() {
    startTransition(async function merge() {
      try {
        await mergeGuestCart();
        setError(null);
        setNotice("Combinamos tus productos.");
      } catch (e) {
        setError(e instanceof Error ? e.message : "No pudimos combinar los carritos.");
      }
    });
  }
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Record<string, boolean>>({});
  const [step, setStep] = useState<CartStep>("cart");
  const count = cart.items.reduce((sum, item) => sum + item.quantity, 0);
  const hasEdits = cart.items.some((item) => editing[`${item.sku}:${item.quantity}:${item.price}`]);
  function handleItemEditing(key: string, isEditing: boolean) {
    setEditing((previous) => ({ ...previous, [key]: isEditing }));
  }
  function handleClear() {
    startTransition(async function empty() {
      try {
        await clearCart();
        setError(null);
      } catch {
        setError("No pudimos vaciar el carrito. Revisá el almacenamiento del navegador e intentá de nuevo.");
      }
    });
  }
  function handleContinue() {
    if (transactional) {
      router.push("/checkout");
      return;
    }
    setStep("details");
    requestAnimationFrame(function focusDetails() {
      document.getElementById("checkout-title")?.focus();
    });
  }
  function handleBack() {
    setStep("cart");
    requestAnimationFrame(function focusSelection() {
      document.getElementById("cart-products-heading")?.focus();
    });
  }
  return (
    <div className={styles.page}>
      {(cart.items.length > 0 || cart.error) && <h1 className="sr-only">Tu carrito.</h1>}
      {cart.owner && !!cart.guestCount && (
        <div className={styles.links}>
          <p>Hay productos de invitado en este dispositivo.</p>
          <button type="button" disabled={pending} onClick={handleMerge}>
            Combinar con mi carrito
          </button>
        </div>
      )}
      {(notice || pending) && <p role="status">{pending ? "Guardando cambios…" : notice}</p>}
      {profileError && (
        <p role="status">No pudimos cargar tus datos de contacto. Podés ingresarlos al hacer el pedido.</p>
      )}
      {!cart.ready && <p role="status">Cargando carrito…</p>}
      {(cart.error || error) && <p role="alert">{error || cart.error}</p>}
      {cart.ready && !cart.items.length && !cart.error && <EmptyCart />}
      {cart.items.length > 0 && (
        <>
          {transactional ? <h2>Tu carrito</h2> : <CartProgress step={step} onBack={handleBack} />}
          <div hidden={step !== "cart"}>
            <div className={styles.layout}>
              <section className={styles.selection} aria-labelledby="cart-products-heading">
                <h2 id="cart-products-heading" tabIndex={-1}>
                  Productos seleccionados <span>({count})</span>
                </h2>
                <p>Podés ajustar las cantidades o quitar un producto de tu selección.</p>
                <ul className={styles.items}>
                  {cart.items.map((item) => (
                    <CartItemRow key={item.sku} item={item} onEditingChange={handleItemEditing} />
                  ))}
                </ul>
              </section>
              <CartSummary
                items={cart.items}
                blocked={pending || Boolean(cart.error) || hasEdits}
                onContinue={handleContinue}
              />
            </div>
          </div>
          {!transactional && (
            <div hidden={step === "cart"} className={styles.checkoutStage}>
              <CheckoutForm
                contact={contact}
                items={cart.items}
                blocked={pending || Boolean(cart.error) || hasEdits}
                hidden={step === "cart"}
                onStepChange={setStep}
              />
            </div>
          )}
        </>
      )}
      {(cart.items.length > 0 || cart.error) && (
        <div className={styles.links}>
          <Link href="/productos">Seguir explorando productos</Link>
          <button type="button" disabled={pending} onClick={handleClear}>
            Vaciar carrito
          </button>
        </div>
      )}
      <noscript>
        <p>Activá JavaScript para ver y administrar el carrito guardado en este navegador.</p>
      </noscript>
    </div>
  );
}
