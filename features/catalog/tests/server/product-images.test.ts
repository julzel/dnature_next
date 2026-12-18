import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import files from "../../data/product-images.generated.json";
import { productImageSrc } from "../../lib/product-image-src";
import { normalizeProductImage } from "../../scripts/normalize-product-image";

test("different whitespace, aspect ratios and transparent edges produce a centered subject", async () => {
  for (const [left, top, background] of [[15, 10, "white"], [320, 200, "transparent"]] as const) {
    const source = await sharp({ create: { width: 200, height: 100, channels: 3, background: "#902030" } })
      .extend({ left, top, right: 50, bottom: 80, background }).png().toBuffer();
    const image = sharp(await normalizeProductImage(source));
    const { format, width, height } = await image.metadata();
    assert.deepEqual([format, width, height], ["webp", 1200, 1200]);
    const { info } = await image.trim({ background: "white", threshold: 40 }).raw().toBuffer({ resolveWithObject: true });
    assert.ok(info.width > 945 && info.width <= 1025);
    assert.ok(Math.abs(info.width / info.height - 2) < 0.03);
    assert.ok(Math.abs(-info.trimOffsetLeft! + info.width / 2 - 600) < 10);
    assert.ok(Math.abs(-info.trimOffsetTop! + info.height / 2 - 600) < 10);
  }
});

test("a pale subject retains its lightest edge and ignores isolated dust", async () => {
  const source = await sharp({ create: { width: 400, height: 400, channels: 3, background: "white" } })
    .composite([
      { input: { create: { width: 160, height: 80, channels: 3, background: "#f5f5f5" } }, left: 120, top: 100 },
      { input: { create: { width: 160, height: 80, channels: 3, background: "#eeeeee" } }, left: 120, top: 180 },
      { input: { create: { width: 2, height: 2, channels: 3, background: "black" } }, left: 20, top: 5 },
    ]).png().toBuffer();
  const pixels = await sharp(await normalizeProductImage(source)).greyscale().raw().toBuffer();
  assert.ok(pixels[150 * 1200 + 600] < 250);
  assert.ok(pixels[1050 * 1200 + 600] < 245);
  assert.ok(pixels[20 * 1200 + 600] > 250);
});

test("only synced Contentful revisions resolve locally, including in previously saved carts", () => {
  const revision = files[0].split("-")[1].split(".")[0];
  const original = `https://images.ctfassets.net/space/asset/${revision}/photo.jpg`;
  assert.equal(productImageSrc(original), `/images/products/${files[0]}`);
  for (const url of [original.replace(revision, "0".repeat(32)), original.replace("images.ctfassets.net", "example.org"), "/images/local.png"]) {
    assert.equal(productImageSrc(url), url);
  }
});
