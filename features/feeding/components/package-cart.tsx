import { Button } from "@/components/button";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useState } from "react";
import { getCartItems, saveValidatedCart, useCart } from "@/features/cart/lib/cart-store";
import { CartStorageError } from "@/features/cart/lib/cart-storage";
import { validateCartAction } from "@/features/cart/actions/validate-cart";
import { formatCatalogPrice } from "@/features/catalog/lib/catalog-money";
import { cartFingerprint, orderTotals } from "@/features/checkout/lib/checkout";
import { assignPackage, mergePackage, packageFingerprint } from "../lib/package-cart";
import type { QuoteRequest, HouseholdRequest } from "../lib/intake";
import type { FeedingPackage, HouseholdQuote, QuoteResponse } from "../lib/result";

export function PackageCart({ pack: initial, petId, request }: { pack: FeedingPackage; petId: string; request: QuoteRequest } | { pack: HouseholdQuote; petId?: never; request: HouseholdRequest }) {
  const [updated, setUpdated] = useState<FeedingPackage | HouseholdQuote>();
  const pack = updated ?? initial;
  const family = "portions" in pack;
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
      const response = await fetch("/api/feeding/quote", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(request),
      });
      if (!response.ok) throw new CartStorageError("No pudimos actualizar la propuesta. Volvé a intentarlo.");
      const result: QuoteResponse | HouseholdQuote = await response.json();
      const current = "pets" in result && "id" in initial
        ? result.pets.find(pet => pet.id === petId)?.packages.find(item => item.id === initial.id)
        : "portions" in result && family ? result : undefined;
      if (!current?.ready) throw new CartStorageError(current?.issues[0] ?? "Esta propuesta requiere revisión. Volvé a calcularla.");
      if (packageFingerprint(current) !== packageFingerprint(pack)) {
        setUpdated(current);
        return;
      }
      const checked = await validateCartAction(mergePackage(previous, current));
      if (!checked.ok) {
        setError(checked.issues?.[0]?.message ?? checked.message);
        return;
      }
      const items = assignPackage(checked.items, previous, current, petId);
      await saveValidatedCart(items, previous);
      setAdded(cartFingerprint(items));
    } catch (failure) {
      setError(failure instanceof CartStorageError ? failure.message : "No pudimos agregar el paquete. Intentá de nuevo.");
    } finally { setPending(false); }
  }
  if (added === cartFingerprint(cart.items)) return <p role="status">{family ? "Compra familiar agregada." : "Paquete agregado."} <Link href="/carrito">Ver carrito</Link></p>;
  return <>
    {updated && <div role="status">
      <p>Cambió tu propuesta. Revisá las cantidades y el precio antes de confirmar.</p>
      {"portions" in updated
        ? updated.portions.map(portion => <p key={portion.id}>{portion.name} · {portion.mix + portion.complement} g al día</p>)
        : <p>{updated.mixDailyGrams + updated.complementDailyGrams} g al día</p>}
      <ul>{updated.lines.map((line, index) => <li key={line.sku + index}>{line.quantity} × {line.name} · {line.presentation} · {formatCatalogPrice(line.quantity * line.price)}</li>)}</ul>
      <strong>Total actualizado con IVA {formatCatalogPrice("totals" in updated ? updated.totals.total : updated.total)}</strong>
    </div>}
    {family && cart.items.length > 0 && <p>
      {pack.lines.some(line => cart.items.some(item => item.sku === line.sku)) &&
        "Ya tenés algunos de estos productos. Las cantidades se sumarán a las que hay en tu carrito. "}
      Total del carrito al agregar la compra, sin envío <strong>{formatCatalogPrice(orderTotals([...cart.items, ...pack.lines], "", "").total)}</strong>
    </p>}
    <Button type="button" onClick={handleAdd} disabled={pending} aria-label={updated ? "Confirmar propuesta actualizada" : family ? "Agregar compra familiar al carrito" : `Agregar paquete ${pack.name} al carrito`}>
      <ShoppingBag size={18} aria-hidden="true" /><span role="status">{pending ? "Verificando…" : updated ? "Confirmar propuesta actualizada" : family ? "Agregar compra familiar al carrito" : "Agregar al carrito"}</span>
    </Button>
    {error && <p role="alert">{error} No se agregó ningún producto. <Link href="/carrito">Revisar carrito</Link></p>}
  </>;
}
