import "server-only";
import { randomUUID } from "node:crypto";
import { getCatalogProductsBySkus } from "@/features/catalog/server/catalog";
import { validateCart } from "@/features/cart/server/validate-cart";
import contact from "@/features/contact/data/contact.json";
import { orderTotals, validateCheckout } from "../lib/checkout";
import { orderMessage } from "../lib/order-message";
import type { OrderDraft, OrderRequest, OrderResult } from "../types/order";

/** Prepare a draft for the customer to review and send. This doesn't reserve stock or collect payment. */
export async function prepareOrder(input: OrderRequest, loadProducts = getCatalogProductsBySkus): Promise<OrderResult> {
  const { fields, errors } = validateCheckout(input?.customer);
  if (Object.keys(errors).length) return { ok: false, message: "Revisá los datos marcados para preparar tu pedido.", fields: errors };
  const checked = await validateCart(input?.items, loadProducts);
  if (!checked.ok) return checked;
  const { items } = checked;
  const draft: Omit<OrderDraft, "message" | "whatsappUrl"> = {
    reference: `DNA-${randomUUID().slice(0, 8).toUpperCase()}`,
    createdAt: new Date().toISOString(), status: "draft", paymentStatus: "unpaid",
    customer: fields, items, totals: orderTotals(items, fields.fulfillment, fields.zone),
  };
  const message = orderMessage(draft);
  const whatsapp = new URL(contact.whatsapp.url);
  whatsapp.searchParams.set("text", message);
  return { ok: true, order: { ...draft, message, whatsappUrl: whatsapp.href } };
}
