import type { ReactNode } from "react";
import styles from "./product-detail.module.css";

export function ProductTabSection({ children }: { children: ReactNode }) {
  return <div className={styles.tabBody}>{children}</div>;
}
