import Image from "next/image";
import { productImageSrc } from "@/features/catalog/lib/product-image-src";
import { formatCatalogPrice } from "@/features/catalog/lib/catalog-money";
import type { CartItem } from "@/features/cart/types/cart";
import styles from "./commerce.module.css";
export function LineItems({ items }: { items: CartItem[] }) {
  return (
    <ul className={styles.items}>
      {items.map((item) => (
        <li key={item.sku} className={styles.line}>
          {item.imageUrl && <Image alt="" src={productImageSrc(item.imageUrl)} width={80} height={80} />}
          <div>
            <strong>{item.name}</strong>
            <p className={styles.muted}>{item.presentation}</p>
            <div className={styles.row}>
              <span>
                {item.quantity} × {formatCatalogPrice(item.price)}
              </span>
              <strong>{formatCatalogPrice(item.price * item.quantity)}</strong>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
