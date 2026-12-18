"use client";

import { Button } from "@/components/button";
import Link from "next/link";
import Image from "next/image";
import { productImageSrc } from "@/features/catalog/lib/product-image-src";
import { useId, useRef, useState, useTransition, type ChangeEvent, type FormEvent } from "react";
import { RefreshCw, Trash2 } from "lucide-react";
import { formatCatalogPrice } from "@/features/catalog/lib/catalog-money";
import { quantityError } from "@/features/product/lib/product-quantity";
import { validateCartItemAction } from "../actions/validate-cart-item";
import { removeCartItem, saveValidatedCartItem } from "../lib/cart-store";
import { CartStorageError } from "../lib/cart-storage";
import { cartEditKey } from "../lib/use-cart-edits";
import type { CartItem } from "../types/cart";
import { QuantityStepper } from "@/components/quantity-stepper";
import styles from "./cart.module.css";

type CartItemRowProps = {
  item: CartItem;
  compact?: boolean;
  onEditingChange: (key: string, editing: boolean) => void;
  onNavigate?: () => void;
};

export function CartItemRow({ item, compact, onEditingChange, onNavigate }: CartItemRowProps) {
  const quantityId = useId();
  const submitting = useRef(false);
  const [quantity, setQuantity] = useState(String(item.quantity));
  const [priceToConfirm, setPriceToConfirm] = useState<number | null>(null);
  const price = priceToConfirm ?? item.price;
  const [feedback, setFeedback] = useState<{ error: boolean; message: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [previousItem, setPreviousItem] = useState(item);
  if (previousItem.quantity !== item.quantity || previousItem.price !== item.price) {
    setPreviousItem(item);
    setQuantity(String(item.quantity));
    setPriceToConfirm(null);
  }
  const invalid = quantityError(quantity, undefined);
  const editingKey = cartEditKey(item);
  function handleQuantityChange(event: ChangeEvent<HTMLInputElement>) {
    const value = event.currentTarget.value;
    setQuantity(value); setFeedback(null);
    onEditingChange(editingKey, Boolean(quantityError(value, undefined)) || Number(value) !== item.quantity || priceToConfirm !== null);
  }
  function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updateQuantity(quantity);
  }
  function handleStep(value: string) {
    setQuantity(value);
    updateQuantity(value);
  }
  function updateQuantity(value: string) {
    if (pending || submitting.current || quantityError(value, undefined)) return;
    submitting.current = true;
    setFeedback(null);
    onEditingChange(editingKey, true);
    startTransition(async function updateQuantity() {
      try {
        const result = await validateCartItemAction({ parentSku: item.parentSku, sku: item.sku, quantity: Number(value), expectedPrice: price });
        if (!result.ok) {
          const updatedPrice = result.options?.find((option) => option.sku === item.sku)?.price;
          if (updatedPrice != null) setPriceToConfirm(updatedPrice);
          setFeedback({ error: true, message: result.message }); return;
        }
        await saveValidatedCartItem(result.item, item.quantity);
        onEditingChange(editingKey, false);
        setPriceToConfirm(null);
        setFeedback({ error: false, message: "Carrito actualizado." });
      } catch (error) { setFeedback({ error: true, message: error instanceof CartStorageError ? error.message : "No pudimos actualizar el carrito. Intentá de nuevo." }); }
      finally { submitting.current = false; }
    });
  }
  function handleRemove() {
    if (pending || submitting.current) return;
    submitting.current = true;
    setFeedback(null);
    onEditingChange(editingKey, true);
    startTransition(async function remove() {
      try {
        await removeCartItem(item.sku);
        onEditingChange(editingKey, false);
      } catch (error) {
        onEditingChange(editingKey, Boolean(invalid) || Number(quantity) !== item.quantity || priceToConfirm !== null);
        setFeedback({ error: true, message: error instanceof CartStorageError ? error.message : "No pudimos quitar el producto. Intentá de nuevo." });
      } finally {
        submitting.current = false;
      }
    });
  }
  const removeButton = (
    <Button variant="ghost" compact className={styles.remove} type="button" onClick={handleRemove} disabled={pending} aria-label={`Quitar ${item.name} del carrito`}>
      <Trash2 size={16} aria-hidden="true" />
      <span>{compact ? "Quitar" : "Quitar producto"}</span>
    </Button>
  );
  const thumbnail = item.imageUrl && <Image src={productImageSrc(item.imageUrl)} alt={compact ? "" : item.name} width={96} height={96} />;
  const unitPrice = formatCatalogPrice(item.price);
  const lineTotal = <p className={styles.lineTotal}>
    {compact && <span className="sr-only">Total del producto </span>}
    {formatCatalogPrice(item.price * item.quantity)}
  </p>;

  return <li className={compact ? `${styles.item} ${styles.previewItem}` : styles.item}>
    {thumbnail && (compact
      ? <div className={styles.image}>{thumbnail}</div>
      : <Link className={styles.image} href={item.path} onNavigate={onNavigate}>{thumbnail}</Link>
    )}
    <div className={styles.itemContent}>
      {item.category && <p className={styles.category}>{item.category}</p>}
      <h3><Link href={item.path} onNavigate={onNavigate}>{item.name}</Link></h3>
      <p className={compact ? styles.itemMeta : undefined}>{unitPrice} por unidad</p>
      {!compact && removeButton}
      {priceToConfirm !== null && <p>Nuevo precio: {formatCatalogPrice(priceToConfirm)}. Actualizá para aceptarlo.</p>}
    </div>
    <div className={styles.itemPurchase}>
      {!compact && lineTotal}
      <form className={styles.itemActions} onSubmit={handleUpdate} aria-busy={pending}>
        <QuantityStepper
          id={quantityId}
          label="Cantidad"
          productName={item.name}
          disableIncrease={Boolean(invalid)}
          value={quantity}
          disabled={pending}
          errorId={invalid ? `${quantityId}-error` : undefined}
          onChange={handleQuantityChange}
          onStep={handleStep}
        />
        {(Number(quantity) !== item.quantity || priceToConfirm !== null || feedback?.error) && <Button variant="ghost" compact className={styles.update} type="submit" disabled={pending || Boolean(invalid)} aria-label={pending ? "Actualizando…" : "Actualizar"}><RefreshCw size={16} aria-hidden="true" /><span>{pending ? "Actualizando…" : "Actualizar"}</span></Button>}
        {pending && <span className={styles.pending} role="status">Actualizando…</span>}
      </form>
      {compact && removeButton}
      {compact && lineTotal}
    </div>
    <div className={styles.itemFeedback}>
      {invalid && <p id={`${quantityId}-error`} role="alert">{invalid}</p>}
      {feedback && <p role={feedback.error ? "alert" : "status"}>{feedback.message}</p>}
    </div>
  </li>;
}
