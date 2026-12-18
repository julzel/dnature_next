import { CommerceShell } from "@/features/orders/components/commerce-shell";
import { OrderDetail } from "@/features/orders/components/order-detail";
export const metadata = { title: "Detalle del pedido", robots: { index: false, follow: false } };
export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <CommerceShell label="Tu compra" title="Tu pedido">
      <OrderDetail params={params} />
    </CommerceShell>
  );
}
