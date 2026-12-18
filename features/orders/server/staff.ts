"use server";
import { z } from "zod";
import { requireStaff } from "./access";
import { transaction, CommerceError, message } from "./sql";
import { event, orders, job } from "./store";
import { adjustPayment, reconcile } from "@/features/payments/server/lifecycle";
import { syncPurchase } from "./sync";

const command = z.object({
  id: z.uuid(),
  action: z.enum(["capture", "void", "refund", "lookup", "link", "prepare", "ship", "deliver", "sync"]),
  external: z.string().trim().max(100).optional(),
});
export async function processOrder(input: z.infer<typeof command>) {
  try {
    const actor = await requireStaff();
    const { id, action, external } = command.parse(input);
    const [order] = await orders("staff", id);
    if (!order) throw new CommerceError("Pedido no disponible.");
    const [attempt] = await transaction((sql) =>
      sql("SELECT id FROM dn_payment_attempts WHERE order_id=$1", id),
    );
    if (action === "lookup") await reconcile(attempt.id);
    else if (action === "capture" || action === "refund" || action === "void")
      await adjustPayment(attempt.id, action, actor, external);
    else if (action === "sync") await syncPurchase(id);
    else
      await transaction(async (sql) => {
        if (action === "link") {
          if (!external || (order.avify_id && external !== order.avify_id))
            throw new CommerceError("Revisá el identificador de Avify.");
          const rows = await sql(
            "UPDATE dn_orders SET avify_id=$1,sync='synced' WHERE id=$2 AND payment='paid' AND sync='review' RETURNING id",
            external,
            id,
          );
          if (!rows.length) throw new CommerceError("La conciliación ya cambió.");
          await job(sql, id, "avify", "done");
        } else {
          const pickup = order.customer.fulfillment === "pickup";
          const [previous, next] =
            action === "prepare"
              ? ["waiting", "preparing"]
              : action === "ship"
                ? ["preparing", pickup ? "ready" : "shipped"]
                : [pickup ? "ready" : "shipped", "delivered"];
          const rows = await sql(
            `UPDATE dn_orders SET fulfillment=$1,status=$2 WHERE id=$3 AND fulfillment=$4 AND payment='paid' AND sync='synced'
          AND NOT EXISTS (SELECT id FROM dn_payment_attempts WHERE order_id=$3 AND reason IS NOT NULL) RETURNING id`,
            next,
            next === "delivered" ? "complete" : "confirmed",
            id,
            previous,
          );
          if (!rows.length)
            throw new CommerceError("Verificá pago, conciliación y entrega antes de avanzar.");
        }
        await event(sql, id, action, actor);
      });
    return { ok: true };
  } catch (error) {
    return { error: message(error) };
  }
}
