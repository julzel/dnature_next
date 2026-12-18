import styles from "./product-detail.module.css";

export function ProductIdentity({ name }: { name: string }) {
  return <div className={styles.identity}>
    <h1>{name}</h1>
  </div>;
}
