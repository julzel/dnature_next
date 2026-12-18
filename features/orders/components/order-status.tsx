"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CircleCheck, Clock3, RefreshCw } from "lucide-react";
import { clearCart, useCart, refreshCart } from "@/features/cart/lib/cart-store";
import { cartFingerprint } from "@/features/checkout/lib/checkout";
import { checkOrder } from "../server/actions";
import { paymentLabels, deliveryLabels, type Order } from "../model";
import styles from "./commerce.module.css";

export function OrderStatus({ order }: { order: Order }) {
  const router = useRouter();
  const cart = useCart();
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [pending, run] = useTransition();
  const clearing = useRef("");
  const verified = order.payment === "paid";
  const unresolved = ["starting", "challenge", "completing", "unknown"].includes(order.payment);
  useEffect(
    function consumeOnce() {
      if (
        order.payment === "authorized" ||
        unresolved ||
        !cart.ready ||
        cart.error ||
        clearing.current === order.id
      )
        return;
      async function cleanup() {
        const name = "dn.checkout." + order.id;
        try {
          const stored = sessionStorage.getItem(name);
          if (!stored) return;
          const request = JSON.parse(stored);
          if (verified) {
            if (cart.owner) await refreshCart();
            else if (request.cart === cartFingerprint(cart.items)) await clearCart();
          }

          if (localStorage.getItem(request.name) === request.key) localStorage.removeItem(request.name);
          sessionStorage.removeItem(name);
        } catch {
          setError("No pudimos actualizar el carrito. Revisalo antes de comprar otra vez.");
        }
      }
      clearing.current = order.id;
      void cleanup();
    },
    [unresolved, verified, cart, order.id, order.payment],
  );
  function refresh() {
    run(async function check() {
      setFeedback("");
      setError("");
      try {
        const data = await checkOrder(order.id);
        if (!data.order) {
          setError(data.error);
          return;
        }
        setFeedback(
          data.order.payment === order.payment
            ? "Consultamos tu pedido. El estado sigue igual."
            : "Actualizamos tu pedido.",
        );
        router.refresh();
      } catch {
        setError("No pudimos consultar el estado. Evitá repetir el pago.");
      }
    });
  }
  return (
    <div className={styles.stack}>
      <p className={styles.badge}>
        {verified ? <CircleCheck aria-hidden="true" /> : <Clock3 aria-hidden="true" />}
        {paymentLabels[order.payment]}
      </p>
      {verified && (
        <>
          <h2>{deliveryLabels[order.fulfillment]}</h2>
          <p>
            {order.mode !== "live"
              ? "La simulación terminó. No hay cargos ni entregas reales."
              : order.sync === "synced"
                ? "Seguí el estado de tu pedido desde acá."
                : "Recibimos tu pago. Estamos confirmando la disponibilidad y la entrega."}
          </p>
        </>
      )}
      {unresolved && (
        <p>
          Si el pago se interrumpió, consultá su estado antes de volver a intentarlo. No repitás el cobro
          mientras lo verificamos.
        </p>
      )}
      {order.payment === "authorized" && (
        <p>La autorización reserva fondos mientras confirmamos tu pedido.</p>
      )}
      {["expired", "declined", "failed"].includes(order.payment) && (
        <p>
          Conservamos tu carrito. <Link href="/checkout">Volver a intentar</Link>
        </p>
      )}
      <button type="button" className={styles.link} onClick={refresh} disabled={pending}>
        <RefreshCw size={18} aria-hidden="true" /> {pending ? "Consultando…" : "Actualizar estado"}
      </button>
      {error && <p role="alert">{error}</p>}
      <p role="status">{feedback}</p>
    </div>
  );
}
