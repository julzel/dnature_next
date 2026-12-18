"use client";

import { lazy, Suspense, useRef, useState, type MouseEvent, type SyntheticEvent } from "react";
import { ShoppingCart, X } from "lucide-react";
import { useCart } from "../lib/cart-store";
import styles from "./cart-drawer.module.css";

const CartPreview = lazy(() => import("./cart-preview"));

export function CartDrawer({ className, current = false }: { className: string; current?: boolean }) {
  const cart = useCart();
  const count = cart.items.reduce((sum, item) => sum + item.quantity, 0);
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  function handleOpen(event: MouseEvent<HTMLButtonElement>) {
    event.currentTarget.focus({ preventScroll: true });
    dialog.current?.showModal();
    setOpen(true);
  }

  async function handleClose() {
    const element = dialog.current;
    if (!element?.open || element.hasAttribute("data-closing")) return;

    // Keep the preview in the top layer until the exit transition finishes.
    element.setAttribute("data-closing", "");
    await Promise.allSettled(element.getAnimations().map((animation) => animation.finished));
    element.close();
    element.removeAttribute("data-closing");
  }

  function handleCancel(event: SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    void handleClose();
  }

  function handleClosed() {
    if (!dialog.current?.open) setOpen(false);
  }

  function handleBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget && event.clientX < event.currentTarget.getBoundingClientRect().left) {
      handleClose();
    }
  }

  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={`Carrito, ${count} ${count === 1 ? "producto" : "productos"}`}
        aria-current={current ? "page" : undefined}
        aria-haspopup="dialog"
        aria-controls="cart-drawer"
        aria-expanded={open}
        onClick={handleOpen}
      >
        <ShoppingCart size={22} strokeWidth={1.5} aria-hidden="true" />
        {count > 0 && (
          <span className={styles.count} data-overflow={count > 99 || undefined} aria-hidden="true">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>
      <dialog
        ref={dialog}
        className={styles.drawer}
        id="cart-drawer"
        aria-labelledby="cart-drawer-title"
        onCancel={handleCancel}
        onClose={handleClosed}
        onClick={handleBackdropClick}
      >
        <div className={styles.heading}>
          <h2 id="cart-drawer-title">Tu carrito</h2>
          <button type="button" className="icon-button" aria-label="Cerrar carrito" onClick={handleClose}>
            <X aria-hidden="true" />
          </button>
        </div>
        {open && (
          <Suspense fallback={<p className={styles.loading} role="status">Cargando carrito…</p>}>
            <CartPreview onClose={handleClose} />
          </Suspense>
        )}
      </dialog>
    </>
  );
}
