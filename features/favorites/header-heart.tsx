"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart } from "lucide-react";

export function HeaderHeart({ className }: { className: string }) {
  const active = usePathname() === "/favoritos";
  return (
    <Link
      href="/favoritos"
      className={className}
      aria-label="Mis favoritos"
      aria-current={active ? "page" : undefined}
    >
      <Heart size={22} strokeWidth={1.5} fill={active ? "#FF6A00" : "none"} aria-hidden="true" />
    </Link>
  );
}
