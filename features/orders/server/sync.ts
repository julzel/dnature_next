import "server-only";
import { reconcile } from "@/features/payments/server/lifecycle";
import { sendSandboxOrder } from "./avify";
import { commerceConfig } from "./config";
import { transaction } from "./sql";
import { event, job, now, orders } from "./store";

export async function syncPurchase(id: string) {
  const config = commerceConfig();
  if (!config.enabled) return;
  const [task] = await transaction((sql) =>
    sql<{ attempts: number }>(
      `UPDATE dn_integration_jobs SET state='running',updated=$1,attempts=attempts+1
    WHERE order_id=$2 AND kind='avify' AND state='queued' AND EXISTS
    (SELECT id FROM dn_orders WHERE id=$2 AND mode=$3 AND payment='paid') AND NOT EXISTS (SELECT id FROM dn_payment_attempts WHERE order_id=$2 AND reason IS NOT NULL) RETURNING attempts`,
      now(),
      id,
      config.mode,
    ),
  );
  if (!task) return;
  let external: string | null = null,
    review = false,
    detail = "staff_confirmation";
  try {
    const [order] = await orders("staff", id);
    if (order.mode === "simulate") {
      const [payment] = await transaction((sql) =>
        sql("SELECT scenario FROM dn_payment_attempts WHERE order_id=$1", id),
      );
      if (payment.scenario === "sync_error" && task.attempts === 1) throw new Error("Simulated outage");
      external = "TEST-" + order.reference;
    } else if (config.writes) {
      external = await sendSandboxOrder(order, async () => {
        const rows = await transaction((sql) =>
          sql(
            "UPDATE dn_integration_jobs SET state='dispatched',updated=$1 WHERE order_id=$2 AND kind='avify' AND state='running' AND NOT EXISTS (SELECT id FROM dn_payment_attempts WHERE order_id=$2 AND reason IS NOT NULL) RETURNING id",
            now(),
            id,
          ),
        );
        if (!rows.length) throw new Error("Lost dispatch");
        review = true;
      });
    } else review = true;
  } catch {
    detail = review ? "verify_external_id" : "check_stock_and_totals";
    review = review || task.attempts >= 3;
    console.error("Order sync requires attention", id, detail);
  }
  const state = review ? "review" : external ? "synced" : "queued";
  await transaction(async (sql) => {
    const updated = await sql(
      "UPDATE dn_orders SET sync=$1,avify_id=COALESCE($2,avify_id) WHERE id=$3 AND payment='paid' AND sync='queued' RETURNING id",
      state,
      external,
      id,
    );
    if (!updated.length) return;
    await job(sql, id, "avify", state === "synced" ? "done" : state, external ? null : detail);
    await event(sql, id, "sync_" + state);
  });
}

export async function runJobs() {
  const { mode } = commerceConfig();
  if (mode === "off") return { processed: 0 };
  const cutoff = new Date(Date.now() - 300000).toISOString();
  const pending = await transaction(async (sql) => {
    await sql(
      "DELETE FROM dn_avify_deliveries WHERE received<$1",
      new Date(Date.now() - 86400000).toISOString(),
    );
    const stalled = await sql(
      `UPDATE dn_integration_jobs SET state='review',detail='verify_external_id' WHERE kind='avify'
      AND state IN ('running','dispatched') AND updated<$1 AND order_id IN (SELECT id FROM dn_orders WHERE mode=$2) RETURNING order_id`,
      cutoff,
      mode,
    );
    for (const row of stalled) await sql("UPDATE dn_orders SET sync='review' WHERE id=$1", row.order_id);
    return sql(
      `SELECT p.id,p.order_id,p.state,p.reason FROM dn_payment_attempts p JOIN dn_orders o ON o.id=p.order_id
      WHERE o.mode=$1 AND ((p.state IN ('starting','challenge','completing') AND p.updated<$2) OR p.state='unknown' OR (p.reason IS NOT NULL AND p.updated<$2)
       OR (p.state='paid' AND o.sync='queued')) ORDER BY p.updated LIMIT 10`,
      mode,
      cutoff,
    );
  });
  let failures = 0;
  for (const row of pending) {
    try {
      if (row.state !== "paid" || row.reason) await reconcile(row.id);
      await syncPurchase(row.order_id);
    } catch {
      failures++;
      console.error("Order reconciliation failed", row.order_id);
    }
  }
  return { processed: pending.length, failures };
}
