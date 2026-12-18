import { allocations } from "@/features/cart/lib/allocations";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useState } from "react";
import { getCartItems, saveValidatedCart, useCart } from "@/features/cart/lib/cart-store";
import { CartStorageError } from "@/features/cart/lib/cart-storage";
import { validateCartAction } from "@/features/cart/actions/validate-cart";
import { cartFingerprint } from "@/features/checkout/lib/checkout";
import { mergePackage } from "../lib/package-cart";
import type { FeedingPackage } from "../lib/result";
import styles from "./feeding-results.module.css";

export function PackageCart({ pack, petId }: { pack: FeedingPackage; petId:string }) {
  const cart = useCart();
  const [added, setAdded] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function handleAdd() {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const previous = getCartItems();
      const checked = await validateCartAction(mergePackage(previous, pack));
      if (!checked.ok) {
        setError(checked.issues?.[0]?.message ?? checked.message);
        return;
      }
      const items=checked.items.map(item=>{
        const old=previous.find(i=>i.sku===item.sku);
        const added=item.quantity-(old?.quantity??0);
        const shares=allocations([...(old?.allocations??[]),...(added?[{pet:petId,quantity:added}]:[])],item.quantity);
        return {...item,allocations:shares};
      });
      await saveValidatedCart(items, previous);
      setAdded(cartFingerprint(items));
    } catch (failure) {
      setError(failure instanceof CartStorageError ? failure.message : "No pudimos agregar el paquete. Intentá de nuevo.");
    } finally { setPending(false); }
  }
  if (added === cartFingerprint(cart.items)) return <p role="status">Paquete agregado. <Link href="/carrito">Ver carrito</Link></p>;
  return <>
    <button type="button" className={styles.addCart} onClick={handleAdd} disabled={pending} aria-label={`Agregar paquete ${pack.name} al carrito`}>
      <ShoppingBag size={18} aria-hidden="true" /><span role="status">{pending ? "Verificando…" : "Agregar al carrito"}</span>
    </button>
    {error && <p role="alert">{error} No se agregó ningún producto. <Link href="/carrito">Revisar carrito</Link></p>}
  </>;
}
