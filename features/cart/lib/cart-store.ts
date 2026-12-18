"use client";
import { useSyncExternalStore } from "react";
import { cartFingerprint } from "@/features/checkout/lib/checkout";
import { sessionChannel } from "@/features/account/auth-client";
import { CartStorageError, parseCart } from "./cart-storage";
import { readAccountCart, updateAccountCart } from "../actions/account-cart";
import { combine, resize } from "./allocations";
import type { CartItem } from "../types/cart";

export const CART_STORAGE_KEY = "dnature.cart.v1";
type Snapshot = {
  items: CartItem[];
  error: string | null;
  ready: boolean;
  owner?: string;
  revision?: number;
  guestCount?: number;
};
const serverSnapshot: Snapshot = { items: [], error: null, ready: false };
let snapshot = serverSnapshot;
let connected = false;
let sequence = 0;
const listeners = new Set<() => void>();
function publish(next: Snapshot) {
  snapshot = next;
  for (const listener of listeners) listener();
}
function guestItems() {
  return parseCart(localStorage.getItem(CART_STORAGE_KEY));
}
function readStorage() {
  try {
    const items = guestItems();
    publish(snapshot.owner ? { ...snapshot, guestCount: items.length } : { items, error: null, ready: true });
  } catch {
    publish({
      ...snapshot,
      ready: true,
      error: "No pudimos leer el carrito guardado. Revisá el almacenamiento del navegador.",
    });
  }
}
function handleStorage(event: StorageEvent) {
  if (event.key === CART_STORAGE_KEY || event.key === null) readStorage();
}
export async function refreshCart() {
  const turn = ++sequence;
  try {
    const data = await readAccountCart();
    if (turn !== sequence) return;
    if (data && "error" in data) {
      publish({ ...serverSnapshot, error: data.error, ready: true });
      return;
    }
    if (data) {
      let guestCount = 0;
      try {
        guestCount = guestItems().length;
      } catch {
        publish({
          ...data,
          ready: true,
          error: "No pudimos leer los productos guardados de invitado en este navegador.",
        });
        return;
      }
      publish({ ...data, error: null, ready: true, guestCount });
    } else {
      snapshot = serverSnapshot;
      readStorage();
    }
  } catch {
    if (turn === sequence)
      publish({
        ...serverSnapshot,
        error: "No pudimos sincronizar el carrito. Recargá la página.",
        ready: true,
      });
  }
}
export function connectCart() {
  connected = true;
  publish(serverSnapshot);
  void refreshCart();
  const session = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(sessionChannel) : null;
  const cart = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("dnature.cart") : null;
  function changed() {
    publish(serverSnapshot);
    window.location.reload();
  }
  function resume(event: PageTransitionEvent) {
    if (event.persisted) changed();
  }
  session?.addEventListener("message", changed);
  cart?.addEventListener("message", refreshCart);
  window.addEventListener("pageshow", resume);
  window.addEventListener("focus", refreshCart);
  return () => {
    connected = false;
    sequence++;
    session?.close();
    cart?.close();
    window.removeEventListener("pageshow", resume);
    window.removeEventListener("focus", refreshCart);
  };
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    window.addEventListener("storage", handleStorage);
    if (!connected) readStorage();
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener("storage", handleStorage);
  };
}
function getSnapshot() {
  return snapshot;
}
function getServerSnapshot() {
  return serverSnapshot;
}
export function useCart() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
export function getCartItems() {
  if (connected && (!snapshot.ready || snapshot.error))
    throw new CartStorageError(snapshot.error || "Esperá mientras sincronizamos el carrito.");
  return snapshot.owner ? snapshot.items : guestItems();
}
async function save(items: CartItem[]) {
  if (snapshot.owner) {
    const { owner, revision } = snapshot;
    const data = await updateAccountCart(owner, revision!, items);
    if ("error" in data) {
      await refreshCart();
      throw new CartStorageError(data.error);
    }
    if (owner !== snapshot.owner) throw new CartStorageError("Cambió tu sesión. Recargá la página.");
    sequence++;
    publish({ ...snapshot, ...data, error: null });
    if (typeof BroadcastChannel !== "undefined") {
      const channel = new BroadcastChannel("dnature.cart");
      channel.postMessage("changed");
      channel.close();
    }
    return;
  }
  if (connected && !snapshot.ready) throw new CartStorageError("Esperá mientras sincronizamos el carrito.");
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
    throw new CartStorageError(
      "No pudimos guardar el carrito en este navegador. Revisá el almacenamiento e intentá de nuevo.",
    );
  }
  publish({ items, error: null, ready: true });
}
// Imported pets receive server IDs. Only carry over assignments for a household
// that explicitly imported the profiles and chose to combine its cart.
export function rememberPetImport(owner: string, pairs: [string, string][]) {
  sessionStorage.setItem("dn.import." + owner, JSON.stringify(pairs));
}

export async function mergeGuestCart() {
  if (!snapshot.owner) return;
  const guest = guestItems();
  const key = "dn.import." + snapshot.owner;
  const imported = new Map<string, string>(JSON.parse(sessionStorage.getItem(key) ?? "[]"));
  const items = guest.map((item) => ({
    ...item,
    allocations: item.allocations?.flatMap(({ pet, quantity }) => {
      const id = imported.get(pet);
      return id ? [{ pet: id, quantity }] : [];
    }),
  }));
  await save(combine(getCartItems(), items));
  sessionStorage.removeItem(key);
  if (cartFingerprint(guestItems()) === cartFingerprint(guest)) localStorage.removeItem(CART_STORAGE_KEY);
  readStorage();
}
export function saveValidatedCartItem(item: CartItem, previousQuantity: number) {
  const items = getCartItems();
  const old = items.find((i) => i.sku === item.sku);
  if ((old?.quantity ?? 0) !== previousQuantity)
    throw new CartStorageError("El carrito cambió en otra pestaña. Revisá la cantidad e intentá de nuevo.");
  const updated = resize(item, old);
  if (!old) return save([...items, updated]);
  return save(items.map((line) => line.sku === item.sku ? updated : line));
}
export function removeCartItem(sku: string) {
  return save(getCartItems().filter((i) => i.sku !== sku));
}
export function clearCart() {
  return save([]);
}
export function saveValidatedCart(items: CartItem[], previous: CartItem[]) {
  if (cartFingerprint(getCartItems()) !== cartFingerprint(previous))
    throw new CartStorageError("El carrito cambió en otra pestaña. Revisalo antes de continuar.");
  return save(parseCart(JSON.stringify(items)));
}
