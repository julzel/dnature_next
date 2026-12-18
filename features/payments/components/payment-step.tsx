"use client";
import { Button } from "@/components/button";
import { NativeSelect } from "@/components/native-select";
import { useEffect, useRef, useState, useTransition, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, MessageCircle, ShieldCheck } from "lucide-react";
import { formatCatalogPrice } from "@/features/catalog/lib/catalog-money";
import { checkoutKey } from "../checkout-key";
import { getCartItems } from "@/features/cart/lib/cart-store";
import { cartFingerprint } from "@/features/checkout/lib/checkout";
import type { OrderDraft } from "@/features/checkout/types/order";
import type { PurchaseOptions } from "@/features/checkout/components/purchase-flow";
import { OrderTotals } from "@/features/checkout/components/order-totals";
import { OrderReview } from "@/features/checkout/components/order-review";
import { checkOrder, payOrder } from "@/features/orders/server/actions";
import { scenarios, type Scenario, type PaymentStart } from "@/features/orders/model";
import styles from "@/features/orders/components/commerce.module.css";

export function PaymentStep({
  order,
  options,
  onEdit,
}: {
  order: OrderDraft;
  options: PurchaseOptions;
  onEdit: () => void;
}) {
  const router = useRouter();
  const [scenario, setScenario] = useState<Scenario>("success");
  const [manual, setManual] = useState(!options.card || order.totals.delivery === null);
  const [pending, run] = useTransition();
  const [error, setError] = useState("");
  const [session, setSession] = useState<PaymentStart>();
  const frame = useRef<HTMLIFrameElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(function focus() {
    heading.current?.focus();
  }, []);
  useEffect(
    function listen() {
      if (!session?.html) return;
      function received(event: MessageEvent) {
        if (
          frame.current &&
          event.source === frame.current.contentWindow &&
          event.data?.order === session?.id
        )
          router.replace("/pedidos/" + session?.id);
      }
      window.addEventListener("message", received);
      return () => window.removeEventListener("message", received);
    },
    [session, router],
  );
  function selectScenario(e: ChangeEvent<HTMLSelectElement>) {
    setScenario(e.target.value as Scenario);
  }
  function selectAssistance() {
    setManual(true);
  }
  function selectCard() {
    setManual(false);
  }
  function inspect() {
    if (session) router.replace("/pedidos/" + session.id);
  }
  function submit() {
    if (pending || session) return;
    setError("");
    run(async function payment() {
      try {
        const items = getCartItems();
        if (cartFingerprint(items) !== cartFingerprint(order.items)) throw new Error();
        const { key, name } = await checkoutKey(options.mode, options.owner, items);
        const result = await payOrder({
          key,
          items,
          customer: order.customer,
          total: order.totals.total,
          scenario,
          owner: options.owner,
        });
        if (!result.payment) {
          setError(result.error);
          return;
        }
        const start = result.payment;
        setSession(start);
        try {
          sessionStorage.setItem(
            "dn.checkout." + start.id,
            JSON.stringify({ key, name, cart: cartFingerprint(items) }),
          );
        } catch {
          setError("Tu navegador no permite limpiar el carrito automáticamente.");
        }
        if (!start.html && !start.challenge) router.replace("/pedidos/" + start.id);
      } catch {
        setError("Perdimos la conexión. Volvé a consultar este pedido sin cambiar tu selección.");
      }
    });
  }
  function authenticate(e: React.MouseEvent<HTMLButtonElement>) {
    if (!session || pending) return;
    const approved = e.currentTarget.value === "yes";
    run(async function confirm() {
      try {
        const result = await checkOrder(session!.id, { attempt: session!.attempt, approved });
        if (result.error) {
          setError(result.error);
          return;
        }
        inspect();
      } catch {
        setError("Consultá el pedido para conocer el resultado.");
      }
    });
  }
  if (manual)
    return (
      <div className={styles.stack}>
        {order.totals.delivery !== null && options.card && (
          <button type="button" className={styles.link} onClick={selectCard}>
            Volver al pago con tarjeta
          </button>
        )}
        <OrderReview order={order} onEdit={onEdit} />
      </div>
    );
  return (
    <div className={styles.stack} aria-busy={pending}>
      <h2 ref={heading} tabIndex={-1}>
        Revisá y pagá
      </h2>
      <div className={styles.row}>
        <div>
          <strong>
            {order.customer.name} · {order.customer.phone}
          </strong>
          <p>
            {order.customer.fulfillment === "pickup"
              ? "Retiro sin costo"
              : [
                  order.customer.province,
                  order.customer.canton,
                  order.customer.district,
                  order.customer.address,
                ].join(", ")}
          </p>
        </div>
        {!session && (
          <button type="button" disabled={pending} className={styles.link} onClick={onEdit}>
            Editar entrega
          </button>
        )}
      </div>
      <OrderTotals totals={order.totals} />
      {session ? (
        <div className={styles.stack}>
          {session.html && (
            <iframe
              title="Pago seguro BAC PowerTranz"
              ref={frame}
              className={styles.frame}
              sandbox="allow-forms allow-scripts allow-popups"
              srcDoc={session.html}
            />
          )}
          {session.challenge && (
            <>
              <h3>Simulación de autenticación 3D Secure</h3>
              <div className={styles.actions}>
                <Button variant="outline" disabled={pending} onClick={authenticate} value="yes">
                  Aprobar prueba
                </Button>
                <button className={styles.link} disabled={pending} onClick={authenticate} value="no">
                  Rechazar
                </button>
              </div>
            </>
          )}
          <p>La sesión dura cinco minutos. Si se interrumpe, revisá el estado antes de pagar de nuevo.</p>
          <button type="button" className={styles.link} onClick={inspect}>
            Consultar el pedido
          </button>
        </div>
      ) : (
        <>
          <h3>
            <ShieldCheck aria-hidden="true" size={18} /> Tarjeta de crédito o débito
          </h3>
          {options.mode === "simulate" ? (
            <label className={styles.field}>
              Resultado de prueba
              <NativeSelect value={scenario} onChange={selectScenario} disabled={pending}>
                {Object.entries(scenarios).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </NativeSelect>
            </label>
          ) : (
            <p>Ingresá los datos de tu tarjeta únicamente en la ventana segura de BAC PowerTranz.</p>
          )}
          {options.mode === "live" && (
            <p>
              El banco autoriza el monto de la compra. Confirmaremos las existencias antes de hacer el cobro.
            </p>
          )}
          <Button type="button" disabled={pending} onClick={submit}>
            {options.mode === "simulate"
              ? "Simular pago de "
              : options.mode === "live"
                ? "Autorizar "
                : "Pagar "}
            {formatCatalogPrice(order.totals.total)}
            <CreditCard aria-hidden="true" />
          </Button>
          <button className={styles.link} type="button" onClick={selectAssistance} disabled={pending}>
            <MessageCircle size={18} aria-hidden="true" /> Coordinar SINPE o transferencia por WhatsApp
          </button>
        </>
      )}
      {pending && <p role="status">Verificando el pedido…</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
