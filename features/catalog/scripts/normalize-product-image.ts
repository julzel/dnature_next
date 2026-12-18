import sharp, { type Sharp } from "sharp";

const canvas = 1200;
const margin = 90;
const size = canvas - 2 * margin;
const background = "#ffffff";

// Measure a small preview so isolated JPEG noise, crumbs and thin scanner
// borders don't decide the crop. Apply the bounds to the full resolution.
async function productBounds(image: Sharp, width: number, height: number) {
  const { data, info } = await image.clone().resize(256, 256, { fit: "inside" })
    .raw().toBuffer({ resolveWithObject: true });
  const rows = new Uint16Array(info.height);
  const columns = new Uint16Array(info.width);
  // Very pale products can be only a few shades darker than the background.
  const sorted = Buffer.from(data).sort();
  const threshold = sorted[Math.floor(sorted.length * 0.02)] > 220 ? 249 : 239;

  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * info.channels;
      if (Math.min(data[i], data[i + 1], data[i + 2]) < threshold) {
        rows[y]++;
        columns[x]++;
      }
    }
  }

  function range(counts: Uint16Array, length: number) {
    // Require a short run of populated lines, then retain a small safety margin.
    const occupied = (count: number, i: number) => count >= 3 && counts[i - 1] >= 3 && counts[i + 1] >= 3;
    const start = counts.findIndex(occupied);
    if (start === -1) return [0, length];
    const end = counts.findLastIndex(occupied);
    const scale = length / counts.length;
    return [Math.max(0, Math.floor((start - 3) * scale)), Math.min(length, Math.ceil((end + 4) * scale))];
  }
  const [left, right] = range(columns, width);
  const [top, bottom] = range(rows, height);
  return { left, top, width: right - left, height: bottom - top };
}

export async function normalizeProductImage(source: Buffer) {
  const { data, info } = await sharp(source, { limitInputPixels: 50_000_000 })
    .autoOrient()
    .flatten({ background })
    .resize(1800, 1800, { fit: "inside", withoutEnlargement: true })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const image = sharp(data, { raw: info });
  const bounds = await productBounds(image, info.width, info.height);
  return image.extract(bounds)
    .resize(size, size, { fit: "contain", background })
    .extend({ top: margin, bottom: margin, left: margin, right: margin, background })
    .webp({ quality: 90 })
    .toBuffer();
}
