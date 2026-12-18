import { PetSpeciesImage } from "@/components/pet-species-image";
import { getBreedArtwork } from "@/features/experience/data/pet-breeds";
import type { PetProfile } from "@/features/experience/data/pet-profiles";
import { calculateDailyPortion } from "@dnature/feeding-engine/portion";
import type { FeedingAnswers } from "../data/questions";
import { feedingPayload } from "../lib/feeding-draft";
import { feedingPetSchema, reviewReason } from "../lib/intake";
import styles from "./feeding.module.css";

function portionLabel(pet: PetProfile, answers: FeedingAnswers) {
  const parsed = feedingPetSchema.safeParse(feedingPayload(pet, answers));
  if (!parsed.success) return "Datos pendientes";
  const profile = parsed.data;
  if (profile.species !== "dog" || reviewReason(profile)) return "Revisión individual";
  const portion = calculateDailyPortion(
    { ...profile, neutered: profile.neutered === "yes" },
    answers.days === "14" ? 14 : 28,
  );
  return portion ? `${portion.dailyGrams} g` : "Revisión individual";
}

export function FeedingReviewIdentity({ pet, answers, tab = false }: { pet: PetProfile; answers: FeedingAnswers; tab?: boolean }) {
  const Wrapper = tab ? "span" : "header";
  const Copy = tab ? "span" : "div";
  const Name = tab ? "strong" : "h2";
  return (
    <Wrapper className={styles.reviewIdentity}>
      <PetSpeciesImage species={pet.species} src={getBreedArtwork(pet.species, pet.breed)} alt="" size={160} />
      <Copy className={styles.identityCopy}>
        <Name>{pet.name}</Name>
        <span>{pet.breed}</span>
      </Copy>
      <span className={styles.dailyEstimate}>
        <span>Porción diaria estimada</span>
        <strong>{portionLabel(pet, answers)}</strong>
      </span>
    </Wrapper>
  );
}
