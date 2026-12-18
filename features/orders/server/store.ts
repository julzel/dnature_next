import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { readLines, writeItems } from "./items";
import { transaction, CommerceError, type Sql } from "./sql";
import { commerceConfig } from "./config";
import type { Order, Scenario } from "../model";
import type { OrderDraft } from "@/features/checkout/types/order";

export type Buyer = { owner: string; guest?: never } | { guest: string; owner?: never };
export function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
export function purchaseKey(buyer: Buyer, key: string) {
  return digest(JSON.stringify([commerceConfig().mode, buyer, key]));
}
export const now = () => new Date().toISOString();

export function event(sql: Sql, id: string, name: string, actor?: string) {
  return sql(
    "INSERT INTO dn_order_events(id,order_id,created,event,actor) VALUES ($1,$2,$3,$4,$5)",
    randomUUID(),
    id,
    now(),
    name,
    actor ?? null,
  );
}
export async function job(
  sql: Sql,
  id: string,
  kind: string,
  state = "queued",
  detail: string | null = null,
) {
  await sql(
    `INSERT INTO dn_integration_jobs(id,order_id,kind,state,updated,detail) VALUES ($1,$2,$3,$4,$5,$6)
    ON CONFLICT(order_id,kind) DO UPDATE SET state=excluded.state,updated=excluded.updated,detail=excluded.detail`,
    randomUUID(),
    id,
    kind,
    state,
    now(),
    detail,
  );
}
type Row = Omit<Order, "customer" | "totals" | "items"> & { customer: string; totals: string };
export async function orders(buyer: Buyer | "staff", id?: string) {
  const { mode } = commerceConfig();
  if (mode === "off" || (buyer !== "staff" && !buyer.owner && (!buyer.guest || !id))) return [];
  return transaction(async (sql) => {
    const args: string[] = [mode];
    let where = "mode=$1";
    if (buyer !== "staff") {
      args.push(buyer.owner ?? buyer.guest);
      where += buyer.owner ? " AND owner=$2" : " AND guest=$2";
    }
    if (id !== undefined) {
      args.push(id);
      where += " AND id=$" + args.length;
    }
    const rows = await sql<Row>(
      `SELECT id,mode,reference,created,customer,totals,status,payment,fulfillment,sync,avify_id FROM dn_orders WHERE ${where} ORDER BY created DESC LIMIT 100`,
      ...args,
    );
    const lines = await readLines(
      sql,
      "order",
      rows.map((row) => row.id),
    );
    return rows.map((row): Order => ({
      ...row,
      customer: JSON.parse(row.customer),
      totals: JSON.parse(row.totals),
      items: [...(lines.get(row.id)?.values() ?? [])],
    }));
  });
}

export async function createPurchase(
  buyer: Buyer,
  draft: OrderDraft,
  key: string,
  scenario: Scenario,
  callbackHash: string,
  revision?: number,
) {
  const { mode, accepting } = commerceConfig();
  if (!accepting || draft.totals.delivery === null || draft.totals.total <= 0)
    throw new CommerceError("Confirmá el envío y el total antes de pagar.");
  const requestKey = purchaseKey(buyer, key);
  const fingerprint = digest(JSON.stringify([draft.items, draft.totals, draft.customer]));
  return transaction(async (sql) => {
    if (buyer.owner) {
      const [cart] = await sql(
        "UPDATE dn_carts SET revision=revision WHERE owner=$1 AND revision=$2 RETURNING revision",
        buyer.owner,
        revision ?? -1,
      );
      if (!cart) throw new CommerceError("El carrito cambió. Consultá tus pedidos y actualizá el carrito.");
      const [active] = await sql(
        "SELECT order_id FROM dn_checkout_claims WHERE mode=$1 AND owner=$2 AND revision=$3",
        mode,
        buyer.owner,
        revision!,
      );
      if (active) return { id: active.order_id, attempt: "", reference: "", existing: true };
    }
    const id = randomUUID(),
      attempt = randomUUID(),
      created = now();
    const reference = "DNA-" + id.replaceAll("-", "").slice(0, 16).toUpperCase();
    const inserted = await sql(
      `INSERT INTO dn_orders(id,mode,reference,owner,guest,request_key,fingerprint,created,customer,totals,status,payment,fulfillment,sync)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'pending','starting','waiting','waiting')
      ON CONFLICT(request_key) DO NOTHING RETURNING id`,
      id,
      mode,
      reference,
      buyer.owner ?? null,
      buyer.guest ?? null,
      requestKey,
      fingerprint,
      created,
      JSON.stringify(draft.customer),
      JSON.stringify(draft.totals),
    );
    if (!inserted.length) {
      const [prior] = await sql("SELECT id,fingerprint FROM dn_orders WHERE request_key=$1", requestKey);
      if (prior.fingerprint !== fingerprint)
        throw new CommerceError("La selección cambió. Revisá el pedido antes de pagar.");
      return { id: prior.id, attempt: "", reference: "", existing: true };
    }
    if (buyer.owner)
      await sql(
        "INSERT INTO dn_checkout_claims(order_id,mode,owner,revision) VALUES($1,$2,$3,$4)",
        id,
        mode,
        buyer.owner,
        revision!,
      );
    await writeItems(sql, "order", id, draft.items);
    await sql(
      `INSERT INTO dn_payment_attempts(id,order_id,state,created,updated,operation,scenario,callback_hash)
      VALUES ($1,$2,'starting',$3,$3,$4,$5,$6)`,
      attempt,
      id,
      created,
      mode === "live" ||
        (mode === "sandbox" && process.env.POWERTRANZ_OPERATION !== "sale") ||
        scenario === "authorize"
        ? "auth"
        : "sale",
      scenario,
      callbackHash,
    );
    await event(sql, id, "created");
    return { id, attempt, reference, existing: false };
  });
}
