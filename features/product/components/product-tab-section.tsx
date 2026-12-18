import type { ReactNode } from "react";
import { SectionEyebrow } from "@/components/section-eyebrow";
import styles from "./product-detail.module.css";

type ProductTabSectionProps = {
  titleId: string;
  eyebrow: string;
  title: string;
  children: ReactNode;
};

export function ProductTabSection({ titleId, eyebrow, title, children }: ProductTabSectionProps) {
  return (
    <section className={styles.tabSection} aria-labelledby={titleId}>
      <header>
        <SectionEyebrow label={eyebrow} />
        <h2 id={titleId}>{title}</h2>
      </header>
      <div className={styles.tabBody}>{children}</div>
    </section>
  );
}
