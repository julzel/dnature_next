"use client";

import { useEffect } from "react";
import { sessionChannel } from "../auth-client";

// Don't leave a previous customer's records or prefilled checkout on screen
// after another tab signs out, or when restoring a browser history snapshot.
export function SessionGuard() {
  useEffect(function watchSession() {
    function reload() { window.location.reload(); }
    function handleRestore(event: PageTransitionEvent) { if (event.persisted) reload(); }
    const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(sessionChannel) : null;
    channel?.addEventListener("message", reload);
    window.addEventListener("pageshow", handleRestore);
    return () => {
      channel?.close();
      window.removeEventListener("pageshow", handleRestore);
    };
  }, []);
  return null;
}
