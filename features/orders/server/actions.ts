"use server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { readHousehold } from "@/features/account/server/household";
import { requests } from "@/features/cart/lib/allocations";
import type { CartItem } from "@/features/cart/types/cart";
import { cartFingerprint, validateDestination } from "@/features/checkout/lib/checkout";
import { prepareOrder } from "@/features/checkout/server/prepare-order";
import type { CheckoutFields } from "@/features/checkout/types/order";
import { finishPayment, reconcile, startPayment } from "@/features/payments/server/lifecycle";
import { scenarios, type Address, type Scenario, type PaymentStart } from "../model";
import { identity } from "./access";
import { commerceConfig, staff } from "./config";
import { accountCart } from "@/features/cart/server/account-cart";
import { addresses } from "./addresses";
import { attachPets } from "./items";
import { purchaseKey, orders } from "./store";
import { CommerceError, transaction, message } from "./sql";
import { syncPurchase } from "./sync";

export async function saveAddress(owner: string, address: Address, remove = false) {
  try {
    const actor = await identity();
    if (!actor?.owner || actor.owner !== owner || typeof remove !== "boolean")
      throw new CommerceError("Volvé a iniciar sesión.");
    const { fields, errors } = validateDestination(address);
    const { zone, province, canton, district } = fields;
    const label = address.label.trim();
    if (!remove && (!label || label.length > 50 || Object.keys(errors).length))
      throw new CommerceError("Completá la zona y la dirección con al menos 10 caracteres de referencia.");
    await transaction(async (sql) => {
      const found = await sql("SELECT id FROM dn_addresses WHERE owner=$1 AND id=$2", owner, address.id);
      if (address.id && !found.length) throw new CommerceError("La dirección ya no está disponible.");
      if (remove) await sql("DELETE FROM dn_addresses WHERE owner=$1 AND id=$2", owner, address.id);
      else {
        if (address.preferred) await sql("UPDATE dn_addresses SET preferred=0 WHERE owner=$1", owner);
        const destination = JSON.stringify({ zone, province, canton, district, address: fields.address });
        if (address.id)
          await sql(
            "UPDATE dn_addresses SET label=$1,destination=$2,preferred=$3 WHERE owner=$4 AND id=$5",
            label,
            destination,
            Number(!!address.preferred),
            owner,
            address.id,
          );
        else
          await sql(
            "INSERT INTO dn_addresses(id,owner,label,destination,preferred) VALUES($1,$2,$3,$4,$5)",
            randomUUID(),
            owner,
            label,
            destination,
            Number(!!address.preferred),
          );
      }
      await sql(
        `UPDATE dn_addresses SET preferred=1 WHERE id=(SELECT id FROM dn_addresses WHERE owner=$1 ORDER BY preferred DESC,id LIMIT 1)`,
        owner,
      );
    });
    return { data: await addresses(owner) };
  } catch (e) {
    return { error: message(e) };
  }
}

export async function payOrder(input: {
  key: string;
  owner?: string;
  items: CartItem[];
  customer: CheckoutFields;
  total: number;
  scenario: Scenario;
}) {
  try {
    const config = commerceConfig();
    if (
      !config.accepting ||
      !z.uuid().safeParse(input.key).success ||
      !Array.isArray(input.items) ||
      input.items.length > 50 ||
      !Object.hasOwn(scenarios, input.scenario)
    )
      throw new CommerceError("Revisá tu pedido.");
    const buyer = await identity();
    if (!buyer || buyer.owner !== input.owner)
      throw new CommerceError("Tu sesión cambió. Recargá el carrito.");
    if (config.mode === "live" && !staff(buyer.owner) && process.env.COMMERCE_PUBLIC !== "true")
      throw new CommerceError("El piloto está disponible para personal autorizado.");
    // Recover a lost response even if the purchased account cart has already
    // been cleared or a catalog change would prevent preparing it again.
    const key = purchaseKey(buyer, input.key);
    const [prior] = await transaction((sql) =>
      sql("SELECT id FROM dn_orders WHERE request_key=$1 AND mode=$2", key, config.mode),
    );
    if (prior) return { payment: { id: prior.id, attempt: "" } as PaymentStart };
    const cart = buyer.owner ? await accountCart(buyer.owner) : null;
    if (cart && cartFingerprint(cart.items) !== cartFingerprint(input.items))
      throw new CommerceError("El carrito cambió. Actualizá tu selección.");
    const prepared = await prepareOrder({ customer: input.customer, items: requests(input.items) });
    if (!prepared.ok) throw new CommerceError(prepared.message);
    const { order } = prepared;
    if (order.totals.total !== input.total || order.totals.delivery === null)
      throw new CommerceError("El total cambió. Revisá tu pedido.");
    order.items = await attachPets(order.items, input.items, buyer.owner);
    const payment = await startPayment(buyer, order, input.key, input.scenario, cart?.revision);
    if (config.mode === "simulate") await syncPurchase(payment.id);
    return { payment };
  } catch (e) {
    return {
      error: message(
        e,
        "No pudimos comprobar el pedido. Conservamos tu selección. Revisá el estado antes de volver a pagar.",
      ),
    };
  }
}

export async function checkOrder(id: string, challenge?: { attempt: string; approved: boolean }) {
  try {
    const buyer = await identity();
    if (!buyer || !z.uuid().safeParse(id).success || !(await orders(buyer, id)).length)
      throw new CommerceError("No se encontró este pedido.");
    const [attempt] = await transaction((sql) =>
      sql("SELECT id,scenario FROM dn_payment_attempts WHERE order_id=$1 ORDER BY created DESC LIMIT 1", id),
    );
    if (challenge) {
      if (
        commerceConfig().mode !== "simulate" ||
        attempt.id !== challenge.attempt ||
        attempt.scenario !== "challenge"
      )
        throw new CommerceError("Verificación no disponible.");
      await finishPayment(attempt.id, challenge.approved === true);
    } else await reconcile(attempt.id);
    if (commerceConfig().mode === "simulate") await syncPurchase(id);
    return { order: (await orders(buyer, id))[0] };
  } catch (e) {
    return { error: message(e, "El pago sigue en verificación. No repitás el cobro.") };
  }
}

export async function assignPurchase(orderId: string, sku: string, pet: string, quantity: number) {
  try {
    const actor = await identity();
    if (!actor?.owner || !z.uuid().safeParse(orderId).success)
      throw new CommerceError("Ingresá a tu cuenta.");
    const owner = actor.owner;
    const [order] = await orders(actor, orderId);
    const item = order?.items.find((i) => i.sku === sku);
    if (
      !item ||
      order.payment !== "paid" ||
      !Number.isSafeInteger(quantity) ||
      quantity < 0 ||
      !(await readHousehold(owner)).pets.some((p) => p.id === pet)
    )
      throw new CommerceError("Revisá el producto y la mascota.");
    await transaction(async (sql) => {
      const locked = await sql(
        "UPDATE dn_orders SET status=status WHERE id=$1 AND owner=$2 AND payment='paid' RETURNING id",
        orderId,
        owner,
      );
      if (!locked.length) throw new CommerceError("El pedido cambió. Revisá el estado.");
      const shares = await sql<{ quantity: number }>(
        "SELECT quantity FROM dn_order_pet_allocations WHERE order_id=$1 AND sku=$2 AND pet<>$3",
        orderId,
        sku,
        pet,
      );
      if (shares.reduce((n, a) => n + a.quantity, quantity) > item.quantity)
        throw new CommerceError("No hay suficientes unidades sin asignar.");
      await sql(
        "DELETE FROM dn_order_pet_allocations WHERE order_id=$1 AND sku=$2 AND pet=$3",
        orderId,
        sku,
        pet,
      );
      if (quantity)
        await sql(
          "INSERT INTO dn_order_pet_allocations(order_id,sku,pet,quantity) VALUES ($1,$2,$3,$4)",
          orderId,
          sku,
          pet,
          quantity,
        );
    });
    return { ok: true };
  } catch (e) {
    return { error: message(e) };
  }
}
