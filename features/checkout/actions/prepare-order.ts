"use server";

import { identity } from "@/features/orders/server/access";
import { prepareOrder } from "../server/prepare-order";
import type { OrderRequest, OrderResult } from "../types/order";

export async function prepareOrderAction(input: OrderRequest, checkout = false): Promise<OrderResult> {
  try {
    const result=await prepareOrder(input);
    if(checkout && result.ok && result.order.totals.delivery!==null) await identity(true);
    return result;
  }
  catch { return { ok: false, message: "No pudimos verificar el precio y la disponibilidad. Conservamos tus datos y tu carrito; intentá generar el pedido de nuevo." }; }
}
