import Link from "next/link";
import { currentCustomer } from "@/features/account/server/session";
import { SessionGuard } from "@/features/account/components/session-guard";
import { addresses } from "@/features/orders/server/addresses";
import { commerceConfig, staff } from "@/features/orders/server/config";
import { PurchaseFlow } from "./purchase-flow";

export async function CheckoutPage() {
  const { accepting, mode } = commerceConfig();
  if (!accepting) return <Link href="/carrito">Continuar desde mi carrito</Link>;
  let user, saved;
  try {
    user = await currentCustomer();
    saved = user ? await addresses(user.id) : [];
  } catch {
    return (
      <p role="alert">
        No pudimos abrir tus datos. <Link href="/carrito">Volver al carrito</Link>
      </p>
    );
  }
  const card = mode !== "live" || staff(user?.id) || process.env.COMMERCE_PUBLIC === "true";
  return (
    <>
      <SessionGuard />
      <PurchaseFlow
        mode={mode}
        card={card}
        saved={saved}
        contact={user ? { name: user.name, phone: user.phone } : undefined}
        owner={user?.id}
      />
    </>
  );
}
