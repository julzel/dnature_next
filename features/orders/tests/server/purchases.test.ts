import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { withAccounts } from "@/features/account/server/database";
import { accountCart, replaceCart } from "@/features/cart/server/account-cart";
import { combine, resize, allocations } from "@/features/cart/lib/allocations";
import { emptyCheckout, orderTotals } from "@/features/checkout/lib/checkout";
import type { OrderDraft } from "@/features/checkout/types/order";
import { adjustPayment, finishPayment, reconcile, startPayment } from "@/features/payments/server/lifecycle";
import { digest, orders } from "../../server/store";
import { transaction } from "../../server/sql";
import { runJobs, syncPurchase } from "../../server/sync";
import { mapProducts, verifyTotals } from "../../server/avify";
import { commerceConfig } from "../../server/config";
import type { Scenario } from "../../model";

Object.assign(process.env, {
  ACCOUNT_DATABASE_URL: process.env.COMMERCE_TEST_DATABASE_URL ?? "",
  ACCOUNT_TEST_DB: "memory",
  BETTER_AUTH_SECRET: randomUUID(),
  BETTER_AUTH_URL: "http://localhost:3100",
  COMMERCE_ISOLATED: "true",
  COMMERCE_MODE: "simulate",
  AVIFY_WRITES: "off",
  COMMERCE_PAUSED: "false",
});
after(async () =>
  withAccounts(async ({ db }) => {
    if (db instanceof Pool) await db.end();
    else db.close();
  }),
);

const item = {
  sku: "S",
  parentSku: "P",
  name: "Demo",
  presentation: "50 g",
  quantity: 2,
  price: 1000,
  path: "/producto/demo",
  imageUrl: null,
};
const draft: OrderDraft = {
  reference: "draft",
  status: "draft",
  paymentStatus: "unpaid",
  createdAt: new Date().toISOString(),
  customer: { ...emptyCheckout, name: "Demo", phone: "88888888", fulfillment: "pickup" },
  items: [item],
  totals: orderTotals([item], "pickup", ""),
  message: "",
  whatsappUrl: "",
};
const guest = { guest: digest(randomUUID()) };
const buy = (scenario: Scenario, key = randomUUID()) => startPayment(guest, draft, key, scenario);
const receipt = async (id: string) => (await orders(guest, id))[0];
test("gates prevent test charges in production and external writes without isolated credentials", () => {
  const env = { NODE_ENV: "test" as const };
  assert.equal(commerceConfig(env).enabled, false);
  assert.throws(() => commerceConfig({ ...env, COMMERCE_MODE: "live" }));
  assert.throws(() => commerceConfig({ ...env, COMMERCE_MODE: "simulate", CONTEXT: "production" }));
  assert.throws(() =>
    commerceConfig({ ...env, COMMERCE_MODE: "simulate", ACCOUNT_DATABASE_URL: "postgres:" }),
  );
  assert.throws(() => commerceConfig({ ...env, COMMERCE_MODE: "simulate", AVIFY_WRITES: "sandbox" }));
  assert.equal(
    commerceConfig({ ...env, COMMERCE_MODE: "simulate", COMMERCE_PAUSED: "true" }).accepting,
    false,
  );
});
test("same checkout key creates one payment and one external order, with guest isolation", async () => {
  const key = randomUUID();
  const [first, second] = await Promise.all([buy("success", key), buy("success", key)]);
  assert.equal(first.id, second.id);
  await Promise.all([syncPurchase(first.id), syncPurchase(first.id)]);
  const order = await receipt(first.id);
  assert.equal(order.payment, "paid");
  assert.equal(order.sync, "synced");
  assert.deepEqual(order.items, [item]);
  assert.equal((await orders({ guest: digest("someone else") }, order.id)).length, 0);
  assert.deepEqual(await orders(guest), []);
  await assert.rejects(
    startPayment(guest, { ...draft, customer: { ...draft.customer, notes: "Changed" } }, key, "success"),
  );
  const paid = await transaction((sql) =>
    sql("SELECT event FROM dn_order_events WHERE order_id=$1 AND event IN ('paid','sync_synced')", first.id),
  );
  assert.equal(paid.length, 2);
  await assert.rejects(
    startPayment(guest, { ...draft, totals: { ...draft.totals, delivery: null } }, randomUUID(), "success"),
  );
});
test("challenge is single-use and failures never enter fulfillment", async () => {
  const start = await buy("challenge");
  assert.equal((await receipt(start.id)).payment, "challenge");
  await Promise.all([finishPayment(start.attempt, true), finishPayment(start.attempt, true)]);
  await finishPayment(start.attempt, false);
  assert.equal((await receipt(start.id)).payment, "paid");
  for (const scenario of ["declined", "expired", "insufficient", "challenge"] as const) {
    const next = await buy(scenario);
    if (scenario === "challenge") await finishPayment(next.attempt, false);
    await syncPurchase(next.id);
    const order = await receipt(next.id);
    assert.equal(order.status, "cancelled");
    assert.equal(order.sync, "waiting");
  }
  const abandoned = await buy("challenge");
  await transaction((sql) =>
    sql(
      "UPDATE dn_payment_attempts SET created=$1,updated=$1 WHERE id=$2",
      new Date(0).toISOString(),
      abandoned.attempt,
    ),
  );
  await runJobs();
  assert.equal((await receipt(abandoned.id)).payment, "expired");
});
test("a timeout uses lookup and an Avify outage retries only the sync", async () => {
  const pending = await buy("timeout");
  assert.equal((await receipt(pending.id)).payment, "unknown");
  await reconcile(pending.attempt);
  assert.equal((await receipt(pending.id)).payment, "paid");
  const outage = await buy("sync_error");
  await syncPurchase(outage.id);
  assert.equal((await receipt(outage.id)).sync, "queued");
  await runJobs();
  assert.equal((await receipt(outage.id)).sync, "synced");
});
test("one capture followed by a single full refund, or a void", async () => {
  const auth = await buy("authorize");
  assert.equal((await receipt(auth.id)).payment, "authorized");
  await adjustPayment(auth.attempt, "capture", "staff");
  assert.equal((await receipt(auth.id)).payment, "paid");
  const results = await Promise.allSettled([
    adjustPayment(auth.attempt, "refund", "staff"),
    adjustPayment(auth.attempt, "refund", "staff"),
  ]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal((await receipt(auth.id)).payment, "refunded");
  const pending = await buy("authorize");
  await adjustPayment(pending.attempt, "void", "staff");
  assert.equal((await receipt(pending.id)).payment, "voided");
  await assert.rejects(adjustPayment(pending.attempt, "capture", "staff"));
});
test("one payment per account cart revision, no clearing later edits or dropping pet shares", async () => {
  const { user } = await withAccounts(({ auth }) =>
    auth.api.signUpEmail({
      body: { email: randomUUID() + "@example.test", name: "Test", password: randomUUID() },
    }),
  );
  const owner = user.id;
  const contents = combine(
    [{ ...item, quantity: 1, allocations: [{ pet: "a", quantity: 1 }] }],
    [{ ...item, quantity: 1, allocations: [{ pet: "b", quantity: 1 }] }],
  );
  assert.deepEqual(resize({ ...item, quantity: 1 }, contents[0]).allocations, [{ pet: "a", quantity: 1 }]);
  assert.throws(() => allocations(contents[0].allocations, 1));
  const first = await replaceCart(owner, 0, contents);
  await assert.rejects(replaceCart(owner, 0, []));
  const pay = () =>
    startPayment({ owner }, { ...draft, items: contents }, randomUUID(), "challenge", first.revision);
  const two = await Promise.all([pay(), pay()]);
  assert.equal(two[0].id, two[1].id);
  const next = await replaceCart(owner, first.revision, [item]);
  await finishPayment(two.find((s) => s.attempt)!.attempt, true);
  assert.deepEqual((await accountCart(owner)).items, [item]);
  assert.deepEqual((await orders({ owner }, two[0].id))[0].items, contents);
  assert.deepEqual(await orders(guest, two[0].id), []);
  await startPayment({ owner }, draft, randomUUID(), "success", next.revision);
  assert.deepEqual((await accountCart(owner)).items, []);
});
test("variant mapping and Avify reconciliation reject ambiguous options, shipping or tax mismatches", async () => {
  const order = await receipt((await buy("success")).id);
  const option = { id: "11", productsSku: ["S"] };
  const product = {
    sku: "P",
    id: 42,
    status: "active",
    qty: 0,
    children: [{ sku: "S", status: "active", qty: 2 }],
    variantOptions: [{ id: "10", values: [option] }],
  };
  assert.deepEqual(mapProducts(order, [product])[0].attributes, [{ key: "10", value: "11" }]);
  assert.throws(() =>
    mapProducts(order, [{ ...product, children: [{ sku: "S", status: "active", qty: 1 }] }]),
  );
  assert.throws(() => mapProducts(order, [{ ...product, status:"inactive" }]));
  assert.throws(() => mapProducts(order, [{ ...product, children:[{...product.children[0],reserved:1}] }]));
  product.variantOptions[0].values.push(option);
  assert.throws(() => mapProducts(order, [product]));
  const totals = {
    currency: "CRC",
    discount: 0,
    subtotal: 2000,
    tax: 260,
    total: 2260,
    shipping: 0,
    items: [{ sku: "S", qty: 2, price: 1000 }],
  };
  verifyTotals(order, totals);
  const bulk = { ...order, items: [{ ...order.items[0], quantity: 77 }], totals: orderTotals([{ quantity: 77, price: 1000 }], "pickup", "") };
  const discounted = { ...totals, subtotal: 77000, discount: 2310, tax: 9710, total: 84400, items: [{ sku: "S", qty: 77, price: 1000 }] };
  verifyTotals(bulk, discounted);
  assert.throws(() => verifyTotals(bulk, { ...discounted, discount: 0 }));
  assert.throws(() => verifyTotals(order, { ...totals, discount: 5 }));
  assert.throws(() => verifyTotals(order, { ...totals, tax: 0 }));
  assert.throws(() => verifyTotals(order, { ...totals, shipping: 3500 }));
});
