import files from "../data/product-images.generated.json";
import { productImageKey } from "./product-image-key";

const available = new Set<string>(files);

// Keep original CMS URLs in saved carts, orders and social metadata. Resolve
// only at display time, including for carts saved before the latest sync.
export function productImageSrc(original: string) {
  const key = productImageKey(original);
  return key && available.has(key) ? `/images/products/${key}` : original;
}
