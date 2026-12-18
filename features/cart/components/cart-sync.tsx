"use client";
import { useEffect } from "react";
import { connectCart } from "../lib/cart-store";

export function CartSync() {
  useEffect(connectCart, []);
  return null;
}
