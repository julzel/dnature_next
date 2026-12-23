"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { change, connect, dismiss, refresh, useFavorites } from "./store";
import styles from "./favorites.module.css";

export function FavoritesSync() {
  const { notice } = useFavorites();
  const [hover, setHover] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(connect, []);
  useEffect(() => {
    if (!notice || notice.error || hover || focused) return;
    const timer = setTimeout(dismiss, 8000);
    return () => clearTimeout(timer);
  }, [notice, hover, focused]);
  function enter() {
    setHover(true);
  }
  function leave() {
    setHover(false);
  }
  function focus() {
    setFocused(true);
  }
  function blur() {
    setFocused(false);
  }
  function undo() {
    leave();
    blur();
    if (notice?.undo) void change(notice.undo, true);
  }
  function close() {
    leave();
    blur();
    dismiss();
  }
  if (!notice) return null;
  return (
    <div className={styles.toast} onPointerEnter={enter} onPointerLeave={leave} onFocus={focus} onBlur={blur}>
      <span role={notice.error ? "alert" : "status"}>{notice.message}</span>
      {notice.error ? (
        <button type="button" onClick={refresh}>
          Reintentar
        </button>
      ) : notice.undo ? (
        <button type="button" onClick={undo}>
          Deshacer
        </button>
      ) : (
        <Link href="/favoritos" onClick={close}>
          Ver favoritos
        </Link>
      )}
      <button type="button" aria-label="Cerrar aviso" onClick={close}>
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
