import { calculateDailyPortion } from "@dnature/feeding-engine/portion";
import { splitRation } from "@dnature/feeding-engine/internal/builder/ration";
import { reviewReason, type FeedingPet, type QuoteRequest } from "./intake";

export const complementPercent = 20;

export function estimateDailyPortion(profile: FeedingPet, days: QuoteRequest["days"] = 28) {
  if (profile.species !== "dog" || reviewReason(profile)) return null;
  const portion = calculateDailyPortion({ ...profile, neutered: profile.neutered === "yes" }, days);
  if (!portion || portion.dailyGrams <= 0) return null;
  const split = splitRation(portion.dailyGrams, complementPercent);
  return { dailyGrams: portion.dailyGrams, mixDailyGrams: split.mix, complementDailyGrams: split.complement };
}
