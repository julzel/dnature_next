import { Button } from "@/components/button";
import type { MouseEvent } from "react";
import { Plus } from "lucide-react";
import { SectionEyebrow } from "@/components/section-eyebrow";
import { MAX_PETS, type PetProfile } from "@/features/experience/data/pet-profiles";
import type { SavedFeedingPlan } from "../lib/saved-feeding-plans";
import { HouseholdPlanner } from "./household-planner";
import { SavedPetPlanRow } from "./saved-pet-plan-row";
import styles from "./saved-pet-plans.module.css";

export function SavedPetPlans({ pets, plans, onAdd, onEditProfile, onEditFeeding }: {
  pets: PetProfile[];
  plans: SavedFeedingPlan[];
  onAdd: () => void;
  onEditProfile: (pet: PetProfile) => void;
  onEditFeeding: (pet: PetProfile) => void;
}) {
  function handleAdd(event: MouseEvent<HTMLButtonElement>) {
    event.currentTarget.focus({ preventScroll: true });
    onAdd();
  }

  return <section className={styles.dashboard} aria-labelledby="saved-pets-title">
    <header className={styles.header}>
      <div>
        <SectionEyebrow label="Mi DNAture" />
        <h1 id="saved-pets-title" tabIndex={-1}>Mis mascotas</h1>
        <p>Estos perfiles están en este navegador. <a href="/mi-dnature">Guardalos en Mi DNAture</a> para acceder desde otros dispositivos y registrar sus vacunas.</p>
      </div>
      {pets.length < MAX_PETS ? <Button type="button" onClick={handleAdd}><Plus size={20} aria-hidden="true" />Agregar mascota</Button>
        : <p>Alcanzaste el máximo de {MAX_PETS} mascotas.</p>}
    </header>
    <HouseholdPlanner key={plans.map(plan => plan.calculatedAt).join()} plans={plans} />
    <ul className={styles.pets} aria-label="Tus mascotas">
      {pets.map((pet) => <SavedPetPlanRow key={pet.id} pet={pet} plan={plans.find(({ pet: saved }) => saved.id === pet.id)}
        onEditProfile={onEditProfile} onEditFeeding={onEditFeeding} />)}
    </ul>
  </section>;
}
