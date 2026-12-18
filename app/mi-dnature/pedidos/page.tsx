import { CommerceShell } from "@/features/orders/components/commerce-shell";
import { AccountOrders } from "@/features/orders/components/account-orders";
export const metadata = { title: "Mis pedidos", robots: { index: false, follow: false } };
export default function Page({ searchParams }: { searchParams: Promise<{ pet?: string }> }) {
  return (
    <CommerceShell label="Mi DNAture" title="Mis pedidos">
      <AccountOrders search={searchParams} />
    </CommerceShell>
  );
}
