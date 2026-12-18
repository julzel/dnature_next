import { notFound } from "next/navigation";
import { SessionGuard } from "@/features/account/components/session-guard";
import { currentCustomer } from "@/features/account/server/session";
import { formatCatalogPrice } from "@/features/catalog/lib/catalog-money";
import { staff, commerceConfig } from "../server/config";
import { orders } from "../server/store";
import { transaction } from "../server/sql";
import { paymentLabels, deliveryLabels } from "../model";
import { StaffControls } from "./staff-controls";
import { LineItems } from "./line-items";
import styles from "./commerce.module.css";

export async function StaffQueue() {
  if (!commerceConfig().enabled || !staff((await currentCustomer())?.id)) notFound();
  const data = await orders("staff");
  const payments = await transaction((sql) =>
    sql(
      `SELECT p.id,p.order_id,p.reason FROM dn_payment_attempts p JOIN dn_orders o ON o.id=p.order_id
    WHERE o.mode=$1 ORDER BY o.created DESC LIMIT 100`,
      commerceConfig().mode,
    ),
  );
  const syncLabels = {
    waiting: "pendiente",
    queued: "en cola",
    review: "requiere revisión",
    synced: "conciliado",
  };
  return (
    <div className={styles.stack}>
      <SessionGuard />
      <p>Últimos 100 pedidos · {commerceConfig().mode === "live" ? "Producción" : "Entorno de prueba"}</p>
      {!data.length && <p>No hay pedidos todavía.</p>}
      {data.map((order) => {
        const payment = payments.find((p) => p.order_id === order.id);
        return (
          <section key={order.id} className={styles.section}>
            <h2>
              {order.reference} · {formatCatalogPrice(order.totals.total)}
            </h2>
            <p>
              {paymentLabels[order.payment]} · {deliveryLabels[order.fulfillment]} · Avify{" "}
              {syncLabels[order.sync]} {order.avify_id}
            </p>
            <p>Transacción {payment?.id}</p>
            {payment?.reason && order.payment !== "refunded" && order.payment !== "voided" && (
              <p role="alert">Verificá el ajuste pendiente en PowerTranz.</p>
            )}
            <details>
              <summary>Ver datos para entrega</summary>
              <p>{Object.values(order.customer).filter(Boolean).join(" · ")}</p>
              <LineItems items={order.items} />
            </details>
            <StaffControls order={order} adjusting={!!payment?.reason} />
          </section>
        );
      })}
    </div>
  );
}
