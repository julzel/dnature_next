import { Header } from "@/features/header/components/header";
import { Footer } from "@/features/footer/components/footer";
import { Suspense } from "react";
import { CustomerCart } from "@/features/cart/components/customer-cart";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata = pageMetadata({ path: "/carrito", title: "Tu carrito", description: "Revisá los productos y las cantidades de tu carrito DNAture.", indexable: false });

export default function CartPage() {
  return <><a className="skip-link" href="#contenido">Saltar al contenido</a><Header solid /><main id="contenido"><Suspense fallback={<p role="status" className="section-space shell">Cargando carrito…</p>}><CustomerCart /></Suspense></main><Footer /></>;
}
