"use client";

import { usePathname } from "next/navigation";
import { CartDrawer } from "@/features/cart/components/cart-drawer";

export function ActiveCartDrawer({ className }: { className: string }) {
  const pathname = usePathname();
  return <CartDrawer className={className} current={pathname === "/carrito"} />;
}
