import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { commerceConfig } from "@/features/orders/server/config";
import { transaction } from "@/features/orders/server/sql";
import { event, now } from "@/features/orders/server/store";

// Optional signed relay. Do not assume Avify's native delivery signs this envelope.
// An external status change prompts review. It can never prove a PowerTranz payment.
export async function POST(request: Request) {
  const secret = process.env.AVIFY_RELAY_SECRET;
  const config = commerceConfig();
  if (!secret || secret.length < 32 || config.mode === "off" || config.mode === "simulate")
    return new Response(null, { status: 404 });
  const timestamp = request.headers.get("x-dnature-time") ?? "";
  const received = Buffer.from(request.headers.get("x-dnature-signature") ?? "", "hex");
  if (
    !/^\d{13}$/.test(timestamp) ||
    Math.abs(Date.now() - Number(timestamp)) > 300000 ||
    received.length !== 32
  )
    return new Response(null, { status: 403 });
  const raw = await request.text();
  const expected = createHmac("sha256", secret)
    .update(timestamp + "." + raw)
    .digest();
  if (raw.length > 8192 || !timingSafeEqual(received, expected)) return new Response(null, { status: 403 });
  const parsed = z
    .object({
      event: z.enum(["create_order", "update_order"]),
      id: z.string().max(100),
      status: z.enum(["complete", "processing", "pending", "closed", "canceled"]),
    })
    .safeParse(await new Response(raw).json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const { id, status } = parsed.data;
  await transaction(async (sql) => {
    const seen = await sql(
      "INSERT INTO dn_avify_deliveries(id,received) VALUES($1,$2) ON CONFLICT(id) DO NOTHING RETURNING id",
      expected.toString("hex"),
      now(),
    );
    if (!seen.length) return;
    const affected = await sql(
      "UPDATE dn_orders SET sync='review' WHERE avify_id=$1 AND mode=$2 AND sync='synced' AND payment='paid' RETURNING id",
      id,
      config.mode,
    );
    for (const row of affected) await event(sql, row.id, "avify_" + status);
  });
  return new Response(null, { status: 204 });
}
