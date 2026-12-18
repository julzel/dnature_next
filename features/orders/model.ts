import type { CartItem } from "@/features/cart/types/cart";
import type { CheckoutFields, OrderTotals } from "@/features/checkout/types/order";

export type Address = Pick<CheckoutFields, "zone" | "province" | "canton" | "district" | "address"> & {
  id: string;
  label: string;
  preferred: boolean;
};
export const paymentLabels = {
  starting: "Iniciando el pago",
  challenge: "Autenticación pendiente",
  completing: "Procesando el pago",
  unknown: "Pago en verificación",
  declined: "Pago rechazado",
  expired: "Sesión vencida",
  failed: "Pago interrumpido",
  authorized: "Fondos autorizados",
  paid: "Pago confirmado",
  refunded: "Pago devuelto",
  voided: "Autorización anulada",
};
export const deliveryLabels = {
  waiting: "Pendiente de confirmación",
  preparing: "En preparación",
  shipped: "En camino",
  ready: "Listo para retirar",
  delivered: "Entregado",
  cancelled: "Cancelado",
};
export type PaymentState = keyof typeof paymentLabels;
export type Order = {
  id: string;
  reference: string;
  created: string;
  customer: CheckoutFields;
  items: CartItem[];
  totals: OrderTotals;
  status: "pending" | "confirmed" | "cancelled" | "complete";
  payment: PaymentState;
  fulfillment: keyof typeof deliveryLabels;
  sync: "waiting" | "queued" | "review" | "synced";
  avify_id: string | null;
  mode: "simulate" | "sandbox" | "live";
};
export const scenarios = {
  success: "Pago aprobado",
  challenge: "Verificación 3D Secure",
  declined: "Tarjeta rechazada",
  insufficient: "Fondos insuficientes",
  expired: "Sesión vencida",
  timeout: "Interrupción después del cobro",
  sync_error: "Avify sin conexión",
  authorize: "Autorizar y capturar después",
};
export type Scenario = keyof typeof scenarios;
export type PaymentStart = { id: string; attempt: string; html?: string; challenge?: boolean };
