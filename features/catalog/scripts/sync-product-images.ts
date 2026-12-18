import { loadEnvConfig } from "@next/env";
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { contentfulImageUrl } from "../lib/contentful-image-url";
import { publishedImages } from "../lib/join-products";
import { productImageKey } from "../lib/product-image-key";
import { loadPublishedProductContent } from "../server/catalog";
import { normalizeProductImage } from "./normalize-product-image";

loadEnvConfig(process.cwd());

const directory = "public/images/products";
const manifest = "features/catalog/data/product-images.generated.json";
const building = process.argv.includes("--build");

async function productSources() {
  const { entries, assets } = await loadPublishedProductContent();
  const byId = new Map(assets.map(asset => [asset.sys.id, asset]));
  const sources = new Map<string, string>();
  for (const { fields } of entries) {
    for (const asset of publishedImages(fields, byId)) {
      const url = contentfulImageUrl(asset.fields.file?.url);
      const key = url && productImageKey(url);
      if (url && key) sources.set(key, url);
      else console.warn("Skipping unsupported product image", asset.sys.id);
    }
  }
  return sources;
}

async function writeAtomic(file: string, data: string | Buffer) {
  const temp = `${file}.${process.pid}.tmp`;
  await writeFile(temp, data);
  await rename(temp, file);
}

async function main() {
  // Preview builds can run offline using the checked-in set of photos.
  const sources = await productSources().catch((error: unknown) => {
    if (!building) throw error;
    console.warn("Using the saved product images. Contentful sync unavailable:", error instanceof Error ? error.message : error);
    return null;
  });
  if (!sources) return;

  await mkdir(directory, { recursive: true });
  const cached = new Set(await readdir(directory));
  const pending = [...sources].filter(([key]) => !cached.has(key));
  console.log(`Product images: ${sources.size} unique, ${pending.length} to process.`);

  async function worker() {
    for (let task = pending.pop(); task; task = pending.pop()) {
      const [key, url] = task;
      try {
        const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(30000) });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const image = await normalizeProductImage(Buffer.from(await response.arrayBuffer()));
        await writeAtomic(join(directory, key), image);
        cached.add(key);
      } catch (error) {
        console.warn("Using original for", key, error instanceof Error ? error.message : error);
      }
    }
  }

  await Promise.all(Array.from({ length: 3 }, worker));
  const files = [...sources.keys()].filter(key => cached.has(key)).sort();
  const serialized = JSON.stringify(files, null, 2) + "\n";
  const previous = await readFile(manifest, "utf8").catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
    return null;
  });
  if (serialized !== previous) await writeAtomic(manifest, serialized);
  console.log(`${files.length} normalized images ready, ${sources.size - files.length} original fallbacks.`);
  if (!building && files.length !== sources.size) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error("Product image sync failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
