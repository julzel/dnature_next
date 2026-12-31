import Link from "next/link";
import { headerLinks } from "../data/navigation";
import navEffect from "@/components/center-out-nav-link.module.css";
import styles from "./header-links.module.css";

export type HeaderLinksProps = {
  links?: readonly { href: string; label: string }[];
  activeHref?: string;
  onNavigate?: () => void;
};

export function HeaderLinks({ links = headerLinks, activeHref, onNavigate }: HeaderLinksProps) {
  return links.map(({ href, label }) => (
    <Link
      key={href}
      href={href}
      className={`${navEffect.link} ${styles.link}`}
      aria-current={activeHref === href ? (href.includes("#") ? "location" : "page") : undefined}
      onClick={onNavigate}
    >
      {label}
    </Link>
  ));
}
