import { pageMetadata } from "@/lib/seo/metadata";
import { CheckoutPage } from "@/features/checkout/components/checkout-page";
import { CommerceShell } from "@/features/orders/components/commerce-shell";
export const metadata = pageMetadata({
  path: "/checkout",
  title: "Tu pedido",
  description: "Entrega y pago de tu pedido.",
  indexable: false,
});
export default function Page() {
  return (
    <CommerceShell label="DNAture · Tu compra" title="Finalizá tu pedido">
      <CheckoutPage />
    </CommerceShell>
  );
}
