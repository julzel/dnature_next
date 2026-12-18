"use client";
import { Button } from "@/components/button";
import { Input } from "@/components/input";
import { NativeSelect } from "@/components/native-select";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { validateCartAction } from "@/features/cart/actions/validate-cart";
import { combine, requests } from "@/features/cart/lib/allocations";
import { getCartItems, saveValidatedCart, useCart } from "@/features/cart/lib/cart-store";
import { assignPurchase } from "../server/actions";
import type { Order } from "../model";
import styles from "./commerce.module.css";

export function OrderTools({ order, pets }: { order: Order; pets: { id: string; name: string }[] }) {
  const [pending, run] = useTransition();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [added, setAdded] = useState(false);
  const cart = useCart();
  const router = useRouter();
  function allocate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setError("");
    setNotice("");
    run(async function assign() {
      try {
        const result = await assignPurchase(
          order.id,
          String(data.get("sku")),
          String(data.get("pet")),
          Number(data.get("quantity")),
        );
        if (result.error) setError(result.error);
        else {
          setNotice("Actualizamos las unidades asignadas.");
          router.refresh();
        }
      } catch {
        setError("Revisá la conexión antes de volver a intentarlo.");
      }
    });
  }
  function reorder() {
    setError("");
    setNotice("");
    run(async function add() {
      try {
        const previous = getCartItems();
        const next = combine(
          previous,
          order.items.map((item) => ({
            ...item,
            allocations: item.allocations?.filter((a) => pets.some((p) => p.id === a.pet)),
          })),
        );
        const result = await validateCartAction(requests(next));
        if (!result.ok) {
          setError(
            [
              result.message,
              ...(result.issues ?? []).map(
                (i) => next.find((p) => p.sku === i.sku)?.name + " · " + i.message,
              ),
            ].join(" "),
          );
          return;
        }
        await saveValidatedCart(
          result.items.map((i) => ({ ...i, allocations: next.find((n) => n.sku === i.sku)?.allocations })),
          previous,
        );
        setAdded(true);
        setNotice("Agregamos los productos disponibles al carrito.");
      } catch {
        setError("No pudimos preparar tu carrito. Revisá los productos y las cantidades.");
      }
    });
  }
  return (
    <div className={styles.stack}>
      {!added ? (
        <Button onClick={reorder} disabled={pending || !cart.ready}>
          Volver a comprar
        </Button>
      ) : (
        <Link href="/carrito">Revisar mi carrito</Link>
      )}
      {!!pets.length && (
        <>
          <h3>¿Para quién compraste?</h3>
          <p className={styles.muted}>
            Elegí una mascota e indicá el total de unidades que le corresponden. Usá cero para quitar la
            asignación. Esto no registra consumo.
          </p>
          {order.items.map((item) => (
            <form key={item.sku} className={styles.section} onSubmit={allocate}>
              <strong>
                {item.name} · {item.presentation} × {item.quantity}
              </strong>
              {item.allocations?.map((a) => (
                <span key={a.pet}>
                  {pets.find((p) => p.id === a.pet)?.name ?? "Mascota anterior"} · {a.quantity}
                </span>
              ))}
              <input type="hidden" name="sku" value={item.sku} />
              <label className={styles.field}>
                Mascota
                <NativeSelect name="pet">
                  {pets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <label className={styles.field}>
                Unidades
                <Input required type="number" name="quantity" min={0} max={item.quantity} />
              </label>
              <Button variant="outline" type="submit" disabled={pending}>
                Guardar asignación
              </Button>
            </form>
          ))}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <p role="status">{pending ? "Verificando…" : notice}</p>
    </div>
  );
}
