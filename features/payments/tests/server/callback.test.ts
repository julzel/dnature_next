import { after, test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID, createHmac } from "node:crypto";
import { POST as callback } from "@/app/api/pagos/powertranz/route";
import { POST as relay } from "@/app/api/integrations/avify/route";
import { POST as jobs } from "@/app/api/commerce/reconcile/route";
import { withAccounts } from "@/features/account/server/database";
import { orders, digest } from "@/features/orders/server/store";
import { transaction } from "@/features/orders/server/sql";
import { emptyCheckout, orderTotals } from "@/features/checkout/lib/checkout";
import { startPayment } from "../../server/lifecycle";

Object.assign(process.env, {
  ACCOUNT_DATABASE_URL: "",
  ACCOUNT_TEST_DB: "memory",
  COMMERCE_MODE: "sandbox",
  AVIFY_WRITES: "off",
  COMMERCE_PAUSED: "false",
  BETTER_AUTH_SECRET: randomUUID(),
  BETTER_AUTH_URL: "https://example.test",
  POWERTRANZ_OPERATION: "sale",
  POWERTRANZ_ID: "test",
  POWERTRANZ_PASSWORD: "test",
  POWERTRANZ_PAGE_SET: "test",
  POWERTRANZ_PAGE_NAME: "test",
  POWERTRANZ_TOKEN_KEY: randomBytes(32).toString("base64"),
  AVIFY_RELAY_SECRET: randomUUID(),
  COMMERCE_JOB_SECRET: randomUUID(),
});
after(async () =>
  withAccounts(async ({ db }) => {
    if ("close" in db) db.close();
  }),
);
test("a hosted callback needs the original nonce, completes only once, and a relay can only flag review", async (t) => {
  const items = [
    {
      sku: "A",
      parentSku: "A",
      price: 500,
      quantity: 1,
      path: "/producto/a",
      name: "Mock",
      presentation: "Test",
      imageUrl: null,
    },
  ];
  const guest = { guest: digest(randomUUID()) };
  let url = "",
    reference = "",
    attempt = "",
    calls = 0;
  t.mock.method(globalThis, "fetch", async (input: string, init: RequestInit) => {
    if (input.endsWith("/spi/Sale")) {
      const body = JSON.parse(String(init.body));
      url = body.ExtendedData.MerchantResponseUrl;
      reference = body.OrderIdentifier;
      attempt = body.TransactionIdentifier;
      return Response.json({
        IsoResponseCode: "SP4",
        SpiToken: "opaque-token",
        RedirectData: "<form></form>",
      });
    }
    assert.equal(input, "https://staging.ptranz.com/Api/spi/Payment");
    calls++;
    return Response.json({
      TransactionIdentifier: attempt,
      OrderIdentifier: reference,
      TotalAmount: 565,
      CurrencyCode: "188",
      Approved: true,
      IsoResponseCode: "00",
    });
  });
  const payment = await startPayment(
    guest,
    {
      reference: "draft",
      createdAt: new Date().toISOString(),
      items,
      customer: { ...emptyCheckout, fulfillment: "pickup" },
      totals: orderTotals(items, "pickup", ""),
      status: "draft",
      paymentStatus: "unpaid",
      message: "",
      whatsappUrl: "",
    },
    randomUUID(),
    "success",
  );
  const request = (address: string) =>
    new Request(address, {
      method: "POST",
      body: new URLSearchParams({
        Response: JSON.stringify({
          TransactionIdentifier: payment.attempt,
          IsoResponseCode: "3D0",
          AuthenticationStatus: "Y",
        }),
      }),
    });
  const fake = new URL(url);
  fake.searchParams.set("nonce", "0".repeat(64));
  assert.equal((await callback(request(fake.href))).status, 400);
  assert.equal((await orders(guest, payment.id))[0].payment, "challenge");
  const responses = await Promise.all([callback(request(url)), callback(request(url))]);
  assert.deepEqual(
    responses.map((s) => s.status),
    [200, 200],
  );
  assert.equal(calls, 1);
  assert.equal((await orders(guest, payment.id))[0].payment, "paid");
  assert.equal((await jobs(new Request("https://example.test"))).status, 403);
  await transaction((sql) =>
    sql("UPDATE dn_orders SET sync='synced',avify_id='external' WHERE id=$1", payment.id),
  );
  const body = JSON.stringify({ event: "update_order", id: "external", status: "canceled" });
  const timestamp = String(Date.now());
  const signature = createHmac("sha256", process.env.AVIFY_RELAY_SECRET!)
    .update(timestamp + "." + body)
    .digest("hex");
  const webhook = (sig: string) =>
    relay(
      new Request("https://example.test", {
        method: "POST",
        headers: { "x-dnature-time": timestamp, "x-dnature-signature": sig },
        body,
      }),
    );
  assert.equal((await webhook("0".repeat(64))).status, 403);
  assert.equal((await webhook(signature)).status, 204);
  assert.equal((await webhook(signature)).status, 204);
  const [order] = await orders(guest, payment.id);
  assert.equal(order.payment, "paid");
  assert.equal(order.sync, "review");
  const events = await transaction((sql) =>
    sql("SELECT event FROM dn_order_events WHERE order_id=$1 AND event='avify_canceled'", order.id),
  );
  assert.equal(events.length, 1);
});
