import Link from "next/link";
import { PurchaseProgress } from "@/features/checkout/components/purchase-progress";
import { notFound } from "next/navigation";
import { readHousehold } from "@/features/account/server/household";
import { SessionGuard } from "@/features/account/components/session-guard";
import { OrderTotals } from "@/features/checkout/components/order-totals";
import { identity } from "../server/access";
import { orders } from "../server/store";
import { OrderStatus } from "./order-status";
import { OrderTools } from "./order-tools";
import { LineItems } from "./line-items";
import styles from "./commerce.module.css";

export async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const buyer = await identity();
  const { id } = await params;
  if (!buyer || !id) notFound();
  const [order] = await orders(buyer, id);
  if (!order) notFound();
  const pets = buyer.owner
    ? (await readHousehold(buyer.owner)).pets.map(({ id, name }) => ({ id, name }))
    : [];
  const c = order.customer;
  return (
    <div className={styles.grid}>
      <SessionGuard />
      <div className={styles.stack}>
        <PurchaseProgress step="confirmation" />
        <h2>{order.reference}</h2>
        {order.mode !== "live" && <strong>Pedido de prueba · Sin valor comercial</strong>}
        <OrderStatus order={order} />
        <div className={styles.section}>
          <h3>{c.fulfillment === "pickup" ? "Retiro" : "Entrega a domicilio"}</h3>
          <p>
            {c.name} · {c.phone}
          </p>
          {c.address && (
            <p>
              {c.province}, {c.canton}, {c.district}
              <br />
              {c.address}
            </p>
          )}
          {c.notes && <p>{c.notes}</p>}
        </div>
        {order.payment === "paid" && <OrderTools order={order} pets={pets} />}
        <nav className={styles.nav}>
          {buyer.owner ? (
            <Link href="/mi-dnature/pedidos">Mis pedidos</Link>
          ) : (
            <p>Guardá este enlace. Podés consultarlo desde este navegador durante 30 días.</p>
          )}
          <Link href="/productos">Seguir comprando</Link>
        </nav>
      </div>
      <aside className={styles.aside}>
        <h2>Resumen de compra</h2>
        <LineItems items={order.items} />
        <OrderTotals totals={order.totals} />
      </aside>
    </div>
  );
}
