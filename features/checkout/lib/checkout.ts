import { priceOrder } from "@dnature/feeding-engine/discounts";
import { validPhone } from "@/lib/phone";
import type { CartItemRequest } from "@/features/cart/types/cart";
import type { CheckoutErrors, CheckoutFields, OrderTotals } from "../types/order";

export const IVA_PERCENT = 13;
export const GAM_DELIVERY_FEE = 3500;
export const MAX_ORDER_LINES = 50;
export const MAX_ORDER_QUANTITY = 999;
export const emptyCheckout: CheckoutFields = {
  name: "",
  phone: "",
  fulfillment: "",
  zone: "",
  province: "",
  canton: "",
  district: "",
  address: "",
  notes: "",
};

/** Price the entire order once. Only volume eligibility is verifiable from public cart lines. */
export function orderTotals(
  items: { price: number; quantity: number }[],
  fulfillment: CheckoutFields["fulfillment"],
  zone: CheckoutFields["zone"],
): OrderTotals {
  const gross = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  if (!Number.isFinite(gross) || gross < 0) throw new RangeError("El importe del pedido no es válido.");
  const merchandise = priceOrder(gross, { firstPurchase: false });
  const subtotal = Math.round(merchandise.subtotal);
  const net = Math.round(merchandise.total);
  const discount = subtotal - net;
  const iva = Math.round((net * IVA_PERCENT) / 100);
  const delivery =
    fulfillment === "pickup" ? 0 : fulfillment === "delivery" && zone === "gam" ? GAM_DELIVERY_FEE : null;
  const total = net + iva + (delivery ?? 0);
  if (!Number.isSafeInteger(total) || total < 0) throw new RangeError("El importe del pedido no es válido.");
  return { subtotal, ...(discount ? { discount } : {}), iva, delivery, total };
}

function cleanFields(value: unknown) {
  const input = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const fields = { ...emptyCheckout };
  for (const key of Object.keys(fields) as (keyof CheckoutFields)[]) {
    const text = typeof input[key] === "string" ? (input[key] as string).trim() : "";
    Object.assign(fields, { [key]: text });
  }
  return fields;
}

function destinationErrors(fields: CheckoutFields) {
  const errors: CheckoutErrors = {};
  if (!["gam", "outside"].includes(fields.zone))
    errors.zone = "Indicá si la dirección está dentro o fuera de la GAM.";
  for (const key of ["province", "canton", "district"] as const) {
    if (!fields[key] || fields[key].length > 100 || /[\r\n]/.test(fields[key]))
      errors[key] = "Completá este campo (máximo 100 caracteres).";
  }
  if (fields.address.length < 10 || fields.address.length > 500)
    errors.address = "Indicá una dirección exacta y referencias (entre 10 y 500 caracteres).";
  return errors;
}

export function validateDestination(value: unknown) {
  const fields = cleanFields(value);
  return { fields, errors: destinationErrors(fields) };
}

export function validateCheckout(value: unknown): { fields: CheckoutFields; errors: CheckoutErrors } {
  const fields = cleanFields(value);
  const errors: CheckoutErrors = {};
  if (!fields.name || fields.name.length > 100 || /[\r\n]/.test(fields.name))
    errors.name = "Ingresá tu nombre (máximo 100 caracteres).";
  if (!validPhone(fields.phone))
    errors.phone = "Ingresá un teléfono válido, con código de país si corresponde.";
  if (!["pickup", "delivery"].includes(fields.fulfillment))
    errors.fulfillment = "Elegí retiro o entrega a domicilio.";
  if (fields.fulfillment === "delivery") {
    Object.assign(errors, destinationErrors(fields));
  } else {
    fields.zone = "";
    fields.province = "";
    fields.canton = "";
    fields.district = "";
    fields.address = "";
  }
  if (fields.notes.length > 500) errors.notes = "Usá un máximo de 500 caracteres.";
  return { fields, errors };
}

export function validOrderItems(value: unknown): value is CartItemRequest[] {
  if (!Array.isArray(value) || !value.length || value.length > MAX_ORDER_LINES) return false;
  const seen = new Set<string>();
  return value.every((item) => {
    if (
      !item ||
      typeof item !== "object" ||
      typeof item.sku !== "string" ||
      !item.sku.trim() ||
      item.sku.length > 200 ||
      typeof item.parentSku !== "string" ||
      !item.parentSku.trim() ||
      item.parentSku.length > 200 ||
      !Number.isSafeInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > MAX_ORDER_QUANTITY ||
      !Number.isFinite(item.expectedPrice) ||
      item.expectedPrice <= 0 ||
      item.expectedPrice > 100_000_000 ||
      seen.has(item.sku)
    )
      return false;
    seen.add(item.sku);
    return true;
  });
}

export function cartFingerprint(
  items: {
    sku: string;
    parentSku: string;
    quantity: number;
    price: number;
    allocations?: { pet: string; quantity: number }[];
  }[],
): string {
  return JSON.stringify(
    items
      .map(({ sku, parentSku, quantity, price, allocations }) => [
        sku,
        parentSku,
        quantity,
        price,
        [...(allocations ?? [])].sort((a, b) => a.pet.localeCompare(b.pet)),
      ])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
  );
}
