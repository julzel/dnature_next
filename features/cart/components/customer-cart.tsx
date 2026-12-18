import { commerceConfig } from "@/features/orders/server/config";
import { currentCustomer } from "@/features/account/server/session";
import { SessionGuard } from "@/features/account/components/session-guard";
import { CartContent } from "./cart-content";

export async function CustomerCart() {
  const customer = await currentCustomer().catch(() => undefined);
  return <>
    {customer && <SessionGuard />}
    <CartContent transactional={commerceConfig().accepting}
      key={customer?.id}
      contact={customer ? { name: customer.name, phone: customer.phone } : undefined}
      profileError={customer === undefined}
    />
  </>;
}
