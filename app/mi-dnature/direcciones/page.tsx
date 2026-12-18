import { CommerceShell } from "@/features/orders/components/commerce-shell";
import { AccountOrders } from "@/features/orders/components/account-orders";
export const metadata = { title: "Mis direcciones", robots: { index: false, follow: false } };
export default function Page() {
  return (
    <CommerceShell label="Mi DNAture" title="Mis direcciones">
      <AccountOrders addressBook />
    </CommerceShell>
  );
}
