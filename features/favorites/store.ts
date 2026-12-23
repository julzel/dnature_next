"use client";
import { useSyncExternalStore } from "react";
import { sessionChannel } from "@/features/account/auth-client";
import { getFavorites, mergeGuestFavorites, setFavorite } from "./actions";
import { combine, favoritesSchema, type Favorite } from "./model";

const key = "dnature.favorites.v1";
type Notice = { message: string; error?: boolean; undo?: string };
type State = { ready: boolean; owner?: string; items: Favorite[]; pending?: string; notice?: Notice };
const initial: State = { ready: false, items: [] };
let state = initial;
let version = 0;
let channel: BroadcastChannel | undefined;
const listeners = new Set<() => void>();
function publish(next: State) {
  state = next;
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function useFavorites() {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => initial,
  );
}
function guest() {
  return combine(favoritesSchema.parse(JSON.parse(localStorage.getItem(key) ?? "[]")));
}
export function dismiss() {
  publish({ ...state, notice: undefined });
}
export async function refresh() {
  const turn = ++version;
  try {
    const account = await getFavorites();
    if (turn !== version) return;
    if (!account) {
      publish({ ready: true, items: guest() });
      return;
    }
    let items = account.items;
    let notice: Notice | undefined;
    try {
      const local = guest();
      if (local.length) {
        items = await mergeGuestFavorites(account.owner, local);
        if (turn !== version) return;
        const remaining = guest().filter((entry) => !items.some((item) => item.parentSku === entry.parentSku));
        if (remaining.length !== local.length) localStorage.setItem(key, JSON.stringify(remaining));
      }
    } catch {
      notice = { error: true, message: "No pudimos sincronizar los favoritos de este navegador." };
    }
    if (turn === version) publish({ ready: true, owner: account.owner, items, notice });
  } catch {
    if (turn === version)
      publish({
        ...initial,
        notice: {
          error: true,
          message: "No pudimos cargar tus favoritos. Revisá tu conexión y el almacenamiento del navegador.",
        },
      });
  }
}
export function connect() {
  const session = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(sessionChannel) : null;
  channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(key) : undefined;
  function reset() {
    publish(initial);
    void refresh();
  }
  function sync() {
    if (!state.pending) void refresh();
  }
  function storage(event: StorageEvent) {
    if (!state.owner && (!event.key || event.key === key)) sync();
  }
  function restore(event: PageTransitionEvent) {
    if (event.persisted) reset();
  }
  session?.addEventListener("message", reset);
  channel?.addEventListener("message", sync);
  window.addEventListener("storage", storage);
  window.addEventListener("pageshow", restore);
  window.addEventListener("focus", sync);
  void refresh();
  return () => {
    version++;
    session?.close();
    channel?.close();
    window.removeEventListener("storage", storage);
    window.removeEventListener("pageshow", restore);
    window.removeEventListener("focus", sync);
  };
}
export async function change(sku: string, selected: boolean) {
  if (!state.ready || state.pending) return;
  const previous = state;
  const turn = ++version;
  try {
    const base = previous.owner ? previous.items : guest();
    let items = selected
      ? combine([{ parentSku: sku, savedAt: new Date().toISOString() }], base)
      : base.filter((item) => item.parentSku !== sku);
    publish({ ...previous, items, pending: sku, notice: undefined });
    if (previous.owner) {
      items = await setFavorite(previous.owner, sku, selected);
      if (turn !== version) return;
      channel?.postMessage("changed");
    } else localStorage.setItem(key, JSON.stringify(items));
    const notice = selected
      ? { message: "Guardado en favoritos" }
      : { message: "Se eliminó de favoritos.", undo: sku };
    publish({ ...previous, items, notice });
  } catch {
    if (turn === version)
      publish({
        ...previous,
        notice: {
          error: true,
          message: "No pudimos guardar el cambio. Actualizá tus favoritos e intentá de nuevo.",
        },
      });
  }
}
