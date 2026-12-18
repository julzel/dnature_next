import "server-only";
import { randomBytes } from "node:crypto";
import { commerceConfig } from "@/features/orders/server/config";
import { CommerceError, transaction } from "@/features/orders/server/sql";
import { createPurchase, digest, event, job, now, type Buyer } from "@/features/orders/server/store";
import type { OrderDraft } from "@/features/checkout/types/order";
import type { Order, PaymentStart, PaymentState, Scenario } from "@/features/orders/model";
import { simulator, type Charge, type Decision } from "./provider";
import { encryptedToken, openToken, powertranz } from "./powertranz";

type Attempt = Charge & {
  reason: string | null;
  updated: string;
  order_id: string;
  state: PaymentState;
  created: string;
  token: string | null;
  mode: Order["mode"];
  totals: string;
};
const ttl = 300_000;
const gateway = (mode: Order["mode"]) => (mode === "simulate" ? simulator : powertranz(mode));

async function findAttempt(id: string, nonce?: string) {
  const [row] = await transaction((sql) =>
    sql<Attempt>(
      `SELECT p.*,o.totals,o.reference,o.mode FROM dn_payment_attempts p
    JOIN dn_orders o ON o.id=p.order_id WHERE p.id=$1 AND o.mode=$2${nonce ? " AND p.callback_hash=$3" : ""}`,
      id,
      commerceConfig().mode,
      ...(nonce ? [digest(nonce)] : []),
    ),
  );
  if (!row) throw new CommerceError("No encontramos este intento de pago.");
  row.amount = JSON.parse(row.totals).total;
  return row;
}

// Only the caller that claims the current state can send a financial operation.
async function transition(attempt: Attempt, next: PaymentState, actor?: string) {
  return transaction(async (sql) => {
    const changed = await sql(
      "UPDATE dn_payment_attempts SET state=$1,updated=$2,token=NULL,reason=NULL WHERE id=$3 AND state=$4 RETURNING id",
      next,
      now(),
      attempt.id,
      attempt.state,
    );
    if (!changed.length) return false;
    const paid = next === "paid";
    const cancelled = ["voided", "refunded", "expired", "failed", "declined"].includes(next);
    await sql(
      `UPDATE dn_orders SET payment=$1,status=$2, sync=CASE WHEN $1='paid' THEN 'queued' ELSE sync END,
      fulfillment=CASE WHEN $2='cancelled' THEN 'cancelled' ELSE fulfillment END WHERE id=$3`,
      next,
      paid ? "confirmed" : cancelled ? "cancelled" : "pending",
      attempt.order_id,
    );
    if (paid || cancelled) {
      const [claim] = await sql<{ owner: string; revision: number }>(
        "DELETE FROM dn_checkout_claims WHERE order_id=$1 RETURNING owner,revision",
        attempt.order_id,
      );
      if (paid && claim) {
        const consumed = await sql(
          "UPDATE dn_carts SET revision=revision+1 WHERE owner=$1 AND revision=$2 RETURNING owner",
          claim.owner,
          claim.revision,
        );
        if (consumed.length) await sql("DELETE FROM dn_cart_items WHERE owner=$1", claim.owner);
      }
    }
    if (attempt.reason)
      await sql(
        "UPDATE dn_integration_jobs SET state='done',updated=$1 WHERE order_id=$2 AND kind='adjustment'",
        now(),
        attempt.order_id,
      );
    await event(sql, attempt.order_id, next, actor);
    if (next === "unknown" || next === "completing") await job(sql, attempt.order_id, "lookup");
    else
      await sql(
        "UPDATE dn_integration_jobs SET state='done',updated=$1 WHERE order_id=$2 AND kind='lookup'",
        now(),
        attempt.order_id,
      );
    if (paid) await job(sql, attempt.order_id, "avify");
    if (cancelled)
      await sql(
        "UPDATE dn_integration_jobs SET state='cancelled' WHERE order_id=$1 AND kind='avify'",
        attempt.order_id,
      );
    return true;
  });
}

export async function startPayment(
  buyer: Buyer,
  draft: OrderDraft,
  key: string,
  scenario: Scenario,
  revision?: number,
): Promise<PaymentStart> {
  const { mode } = commerceConfig();
  if (mode === "off" || (mode !== "simulate" && scenario !== "success"))
    throw new CommerceError("Medio de pago no disponible.");
  const nonce = randomBytes(32).toString("hex");
  const purchase = await createPurchase(buyer, draft, key, scenario, digest(nonce), revision);
  const { id, attempt } = purchase;
  if (purchase.existing) return { id, attempt };
  const charge = await findAttempt(attempt);
  const url = new URL("/api/pagos/powertranz", process.env.BETTER_AUTH_URL || "http://localhost:3000");
  url.searchParams.set("attempt", attempt);
  url.searchParams.set("nonce", nonce);
  let session;
  try {
    session = await gateway(mode).initiatePayment(charge, url.href);
  } catch {
    await transition(charge, "failed");
    return { id, attempt };
  }
  const token = mode === "simulate" ? session.token : encryptedToken(session.token, attempt);
  await transaction(async (sql) => {
    const updated = await sql(
      "UPDATE dn_payment_attempts SET state='challenge',token=$1,updated=$2 WHERE id=$3 AND state='starting' RETURNING id",
      token,
      now(),
      attempt,
    );
    if (!updated.length) throw new CommerceError("Sesión de pago vencida.");
    await sql("UPDATE dn_orders SET payment='challenge' WHERE id=$1", id);
    await event(sql, id, "challenge");
  });
  if (mode !== "simulate") return { id, attempt, html: session.html };
  if (scenario === "challenge") return { id, attempt, challenge: true };
  await finishPayment(attempt, scenario !== "expired");
  return { id, attempt };
}

export async function finishPayment(id: string, authenticated: boolean, nonce?: string) {
  const a = await findAttempt(id, nonce);
  if (a.mode !== "simulate" && !nonce) throw new CommerceError("Falta la confirmación del banco.");
  if (a.state !== "challenge" || !a.token) return a.order_id;
  const expired = Date.now() - Date.parse(a.created) >= ttl || a.scenario === "expired";
  if (expired || !authenticated) {
    await transition(a, expired ? "expired" : "declined");
    return a.order_id;
  }
  const token = a.mode === "simulate" ? a.token : openToken(a.token, id);
  if (!(await transition(a, "completing"))) return a.order_id;
  let result: Decision;
  try {
    result = await gateway(a.mode).completePayment(a, token);
  } catch {
    result = "unknown";
  }
  await transition({ ...a, state: "completing" }, result);
  return a.order_id;
}

export async function reconcile(id: string) {
  const a = await findAttempt(id);
  if (["starting", "challenge"].includes(a.state) && Date.now() - Date.parse(a.created) >= ttl) {
    await transition(a, "expired");
    return;
  }
  const expected =
    a.reason === "refund"
      ? "refunded"
      : a.reason === "capture"
        ? "paid"
        : a.reason === "void"
          ? "voided"
          : null;
  if (!expected && !["unknown", "completing"].includes(a.state)) return;
  if (a.mode !== "simulate") {
    // Limit lookups from repeated refreshes and rotate inconclusive attempts to the back of the queue.
    const claimed = await transaction((sql) =>
      sql(
        "UPDATE dn_payment_attempts SET updated=$1 WHERE id=$2 AND state=$3 AND updated<$4 RETURNING id",
        now(),
        a.id,
        a.state,
        new Date(Date.now() - 15000).toISOString(),
      ),
    );
    if (!claimed.length) return;
  }
  const result = await gateway(a.mode).getTransaction(a);
  if (result !== "unknown" && (!expected || expected === result)) await transition(a, result);
}

export async function adjustPayment(
  id: string,
  action: "capture" | "refund" | "void",
  actor: string,
  external?: string,
) {
  const a = await findAttempt(id);
  if (a.state !== (action === "refund" ? "paid" : "authorized"))
    throw new CommerceError("El estado del pago cambió. Actualizá el pedido.");
  // A lost adjustment response requires staff review. Never repeat a reversal on timeout.
  const claimed = await transaction(async (sql) => {
    const rows = await sql(
      "UPDATE dn_payment_attempts SET reason=$1,updated=$2 WHERE id=$3 AND state=$4 AND reason IS NULL RETURNING id",
      action,
      now(),
      id,
      a.state,
    );
    if (rows.length) {
      if (action === "capture" && a.mode === "live") {
        if (!external)
          throw new CommerceError("Confirmá el inventario y vinculá el pedido de Avify antes de capturar.");
        const linked = await sql(
          "UPDATE dn_orders SET avify_id=$1 WHERE id=$2 AND payment='authorized' AND avify_id IS NULL RETURNING id",
          external,
          a.order_id,
        );
        if (!linked.length) throw new CommerceError("Verificá el vínculo del pedido antes de continuar.");
      }
      await job(sql, a.order_id, "adjustment", "review", action);
      await event(sql, a.order_id, action + "_requested", actor);
    }
    return !!rows.length;
  });
  if (!claimed) throw new CommerceError("Ya hay una solicitud pendiente de revisión.");
  const result = await gateway(a.mode)
    [action](a)
    .catch(() => "unknown" as const);
  if (result === "unknown") {
    throw new CommerceError("Verificá el movimiento en PowerTranz antes de continuar.");
  }
  await transition({ ...a, reason: action }, result, actor);
}
