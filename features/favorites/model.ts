import { z } from "zod";

export const skuSchema = z.string().trim().min(1).max(200);
export const favoritesSchema = z.array(
  z.object({
    parentSku: skuSchema,
    savedAt: z.iso.datetime(),
  }),
);
export type Favorite = z.infer<typeof favoritesSchema>[number];

export function combine(...lists: Favorite[][]) {
  const unique = new Map<string, Favorite>();
  for (const item of lists.flat()) {
    const old = unique.get(item.parentSku);
    if (!old || Date.parse(old.savedAt) < Date.parse(item.savedAt)) unique.set(item.parentSku, item);
  }
  return [...unique.values()].sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt));
}
