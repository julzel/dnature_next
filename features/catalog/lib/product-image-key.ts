// Contentful changes the file revision segment when an image is replaced.
// Bump the prefix when the normalization recipe changes.
export function productImageKey(url: string) {
  const revision = /^https:\/\/images\.ctfassets\.net\/[\w-]+\/[\w-]+\/([a-f0-9]{32})\//.exec(url)?.[1];
  return revision ? `v2-${revision}.webp` : null;
}
