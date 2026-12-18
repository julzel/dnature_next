import "server-only";
import type { Scenario } from "@/features/orders/model";

export type Charge = {
  id: string;
  reference: string;
  amount: number;
  operation: "sale" | "auth";
  scenario: Scenario;
};
export type Decision = "paid" | "authorized" | "declined" | "unknown" | "refunded" | "voided";
export interface Provider {
  initiatePayment(charge: Charge, returnUrl: string): Promise<{ token: string; html?: string }>;
  completePayment(charge: Charge, token: string): Promise<Decision>;
  getTransaction(charge: Charge): Promise<Decision>;
  capture(charge: Charge): Promise<Decision>;
  refund(charge: Charge): Promise<Decision>;
  void(charge: Charge): Promise<Decision>;
}

export const simulator: Provider = {
  async initiatePayment(charge) {
    return { token: charge.id };
  },
  async completePayment(charge, token) {
    if (token !== charge.id || ["declined", "insufficient"].includes(charge.scenario)) return "declined";
    if (charge.scenario === "timeout") return "unknown";
    return charge.operation === "auth" ? "authorized" : "paid";
  },
  async getTransaction(charge) {
    return charge.scenario === "timeout" ? "paid" : "unknown";
  },
  async capture() {
    return "paid";
  },
  async refund() {
    return "refunded";
  },
  async void() {
    return "voided";
  },
};
