import "server-only";
import { inventory } from "@dnature/feeding-engine/avify";
import { queryAvify } from "@/lib/server/avify-client";
import type { Order } from "../model";
import { commerceConfig } from "./config";
import { z } from "zod";

const product = z.object({
  id: z.coerce.number().int().positive(),
  sku: z.string(),
  status: z.string().nullable(),
  qty: z.number().nullable(),
  reserved: z.number().nullish(), onDemand: z.boolean().nullish(),
  children: z
    .array(z.object({ sku: z.string(), status: z.string().nullable(), qty: z.number().nullable(), reserved: z.number().nullish(), onDemand: z.boolean().nullish() }))
    .nullish(),
  variantOptions: z
    .array(
      z.object({
        id: z.coerce.string(),
        values: z.array(
          z.object({
            id: z.coerce.string(),
            productsSku: z.array(z.string()),
          }),
        ),
      }),
    )
    .nullish(),
});

export function mapProducts(order: Order, products: z.infer<typeof product>[]) {
  return order.items.map((item) => {
    const parents = products.filter((p) => p.sku === item.parentSku);
    if (parents.length !== 1) throw new Error("Missing or ambiguous parent");
    const [parent] = parents;
    const candidates =
      item.sku === parent.sku ? [parent] : (parent.children ?? []).filter((child) => child.sku === item.sku);
    if (
      parent.status !== "active" ||
      candidates.length !== 1 ||
      candidates[0].status !== "active" ||
      (inventory({ qty:candidates[0].qty, reserved:candidates[0].reserved ?? null, onDemand:candidates[0].onDemand ?? false }).available ?? 0) < item.quantity
    )
      throw new Error("Unavailable presentation");
    const attributes = (parent.variantOptions ?? []).map((option) => {
      const selected = option.values.filter((v) => v.productsSku.includes(item.sku));
      if (selected.length !== 1) throw new Error("Ambiguous variant");
      return { key: option.id, value: selected[0].id };
    });
    if (item.parentSku !== item.sku && !attributes.length) throw new Error("Missing variant");
    return { id: parent.id, sku: parent.sku, attributes, qty: item.quantity, options: [] };
  });
}

export function verifyTotals(order: Order, raw: unknown) {
  const totals = z
    .object({
      currency: z.literal("CRC"),
      tax: z.number(),
      shipping: z.number(),
      subtotal: z.number(),
      discount: z.number(),
      total: z.number(),
      items: z.array(z.object({ sku: z.string(), qty: z.number(), price: z.number() })),
    })
    .parse(raw);
  if (
    order.totals.total !== totals.total ||
    order.totals.iva !== totals.tax ||
    order.totals.delivery !== totals.shipping ||
    order.totals.subtotal !== totals.subtotal ||
    totals.discount !== (order.totals.discount ?? 0) ||
    totals.items.length !== order.items.length ||
    order.items.some(
      (i) => !totals.items.some((a) => a.sku === i.sku && a.qty === i.quantity && a.price === i.price),
    )
  )
    throw new Error("Avify totals differ");
}

// Only test identities and the sandbox endpoint are eligible for API writes.
// A dispatched createOrder is never retried without resolving its external ID.
export async function sendSandboxOrder(order: Order, beforeDispatch: () => Promise<void>) {
  const config = commerceConfig();
  if (!config.writes || order.mode !== "sandbox" || order.payment !== "paid")
    throw new Error("Sandbox writes disabled");
  const locationId = Number(process.env.AVIFY_SANDBOX_LOCATION);
  const products: z.infer<typeof product>[] = [];
  for (let page = 1; page <= 100; page++) {
    const result = await queryAvify(
      `query ProductOptions($page:Int,$location:Int){
      products(pageNum:$page,pageSize:100,locationId:$location){totalCount products{id sku status qty reserved onDemand children{sku status qty reserved onDemand} variantOptions{id values{id productsSku}}}}
    }`,
      { page, location: locationId },
      true,
    );
    const data = z.object({ totalCount: z.number(), products: z.array(product) }).parse(result.products);
    products.push(...data.products);
    if (page * 100 >= data.totalCount) break;
  }
  const cart = await queryAvify(
    `mutation Add($products:[CreateOrderProductInput]!){
    addCartProduct(products:$products,sessionCookie:"",cartId:""){cartId sessionCookie errors}
  }`,
    { products: mapProducts(order, products) },
    true,
  );
  const { cartId, sessionCookie } = z
    .object({
      cartId: z.string().min(1),
      sessionCookie: z.string().min(1),
      errors: z.array(z.unknown()).max(0).nullish(),
    })
    .parse(cart.addCartProduct);
  const totals = await queryAvify(
    `query Totals($cartId:String!,$sessionCookie:String!){
    cartTotals(cartId:$cartId,sessionCookie:$sessionCookie){subtotal tax shipping discount total currency items{sku qty price}}
  }`,
    { cartId, sessionCookie },
    true,
  );
  verifyTotals(order, totals.cartTotals);
  await beforeDispatch();
  const result = await queryAvify(
    `mutation Create($cartId:String!,$sessionCookie:String!,$payment:CreateOrderPaymentInput!,
    $shipping:CreateOrderShippingInput!,$customer:CreateOrderCustomerInput,$locationId:Int,$tags:[String]){
    createOrder(cartId:$cartId,sessionCookie:$sessionCookie,payment:$payment,shipping:$shipping,customer:$customer,locationId:$locationId,tags:$tags){id}
  }`,
    {
      cartId,
      sessionCookie,
      locationId,
      tags: ["dnature-sandbox", order.reference],
      customer: {
        firstName: "Prueba",
        lastName: "DNAture",
        email: "checkout@example.invalid",
        telephone: "+506 00000000",
      },
      shipping: {
        country: "CR",
        createShipping: false,
        state: "San José",
        city: "San José",
        district: "Carmen",
        postCode: "10101",
        street: "Prueba sin envío",
      },
      payment: { paymentMethod: "checkmo", invoiceRequired: false, sameAsShipping: true },
    },
    true,
  );
  return z.object({ id: z.string().min(1) }).parse(result.createOrder).id;
}
