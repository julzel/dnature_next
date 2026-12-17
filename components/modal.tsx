"use client";

import type { MouseEvent, ReactNode, RefObject, SyntheticEvent } from "react";
import { X } from "lucide-react";

export function Modal({ dialogRef, titleId, children, onClose, className = "" }: {
  dialogRef: RefObject<HTMLDialogElement | null>;
  titleId: string;
  children: ReactNode;
  onClose?: () => void;
  className?: string;
}) {
  function close() { dialogRef.current?.close(); }
  function handleBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) close();
  }
  function handleCancel(event: SyntheticEvent<HTMLDialogElement>) {
    // Escape should only dismiss the top dialog when opened inside a drawer.
    event.stopPropagation();
  }
  function handleClose(event: SyntheticEvent<HTMLDialogElement>) {
    event.stopPropagation();
    onClose?.();
  }
  return <dialog ref={dialogRef} aria-labelledby={titleId} className={`modal ${className}`} onCancel={handleCancel} onClose={handleClose} onClick={handleBackdrop}>
    <div className="modal-content">
      <button type="button" className="icon-button modal-close" aria-label="Cerrar ventana" onClick={close}><X size={22} aria-hidden="true" /></button>
      {children}
    </div>
  </dialog>;
}
