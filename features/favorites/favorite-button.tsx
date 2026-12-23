"use client";
import { Heart, LoaderCircle } from "lucide-react";
import { change, useFavorites } from "./store";
import styles from "./favorites.module.css";

export function FavoriteButton({ sku, name, detail = false }: { sku: string; name: string; detail?: boolean }) {
  const { items, ready, pending } = useFavorites();
  const saved = items.some((item) => item.parentSku === sku);
  function handleClick() {
    if (saved && location.pathname === "/favoritos")
      document.getElementById("favorite-title")?.focus({ preventScroll: true });
    void change(sku, !saved);
  }
  return (
    <button
      type="button"
      className={styles.heart}
      data-detail={detail}
      aria-label={`Favorito: ${name}`}
      aria-pressed={saved}
      aria-busy={pending === sku}
      disabled={!ready || !!pending}
      onClick={handleClick}
    >
      {pending === sku ? (
        <LoaderCircle aria-hidden="true" size={22} />
      ) : (
        <Heart aria-hidden="true" size={22} fill={saved ? "#FF6A00" : "none"} />
      )}
      {detail && <span>{saved ? "En favoritos" : "Guardar en favoritos"}</span>}
    </button>
  );
}
