import "server-only";
export { transaction, type Sql } from "@/features/account/server/transaction";
import { IntegrationError } from "@/lib/server/integration-error";

export class CommerceError extends Error {}
export function message(error: unknown, fallback = "No pudimos completar la operación. Volvé a intentarlo.") {
  if (error instanceof CommerceError) return error.message;
  if (error instanceof IntegrationError) {
    console.error("Commerce integration failed", error.service, error.code, error.status);
    return "No pudimos verificar el catálogo. Conservamos tu selección. Volvé a intentarlo en unos minutos.";
  }
  console.error("Commerce operation failed", error instanceof Error ? error.name : "Unknown");
  return fallback;
}
