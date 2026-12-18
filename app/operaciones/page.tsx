import { CommerceShell } from "@/features/orders/components/commerce-shell";
import { StaffQueue } from "@/features/orders/components/staff-queue";
export const metadata = { title: "Operaciones", robots: { index: false, follow: false } };
export default function Page() {
  return (
    <CommerceShell label="DNAture · Interno" title="Gestión de pedidos">
      <StaffQueue />
    </CommerceShell>
  );
}
