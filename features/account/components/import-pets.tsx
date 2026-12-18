import { Button } from "@/components/button";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { useStoredPets } from "@/features/experience/hooks/use-stored-pets";
import { PET_STORAGE_KEY, savePetProfiles } from "@/features/experience/data/pet-storage";
import { DRAFT_KEY } from "@/features/feeding/lib/intake";
import { readFeedingDraft } from "@/features/feeding/lib/feeding-draft";
import { answersFromPlans, FEEDING_PLANS_KEY, readFeedingPlans } from "@/features/feeding/lib/saved-feeding-plans";
import { parseDetails, type Command } from "../model";
import styles from "./account.module.css";

type Props = { pending: boolean; onImport: (command: Command) => Promise<boolean> };

export function ImportPets({ pending, onImport }: Props) {
  const stored = useStoredPets();
  const [hide, setHide] = useState(false);
  const [warning, setWarning] = useState("");
  const [skipPlans, setSkipPlans] = useState(false);
  function handleHide() { setHide(true); }
  function handleChoice() { setSkipPlans(!skipPlans); }

  async function handleImport() {
    if (pending) return;
    const { pets } = stored;
    const { plans, error } = readFeedingPlans(pets);
    if (error && !skipPlans) { setWarning(error); return; }
    const draft = readFeedingDraft(pets);
    const saved = answersFromPlans(plans);
    const profiles = [];
    for (const pet of pets) {
      const scoped = readFeedingDraft([pet], `${DRAFT_KEY}.${pet.id}`);
      // The group draft predates a completed plan. A later drawer edit
      // can replace only that pet's answers, never a sibling's.
      const parsed = parseDetails({ ...draft.values, ...saved, ...scoped.values }, `${pet.id}.`);
      if (draft.error || scoped.error || !parsed.success) {
        setWarning(draft.error || scoped.error || `Revisá las respuestas de ${pet.name} en la guía antes de guardar.`);
        return;
      }
      profiles.push({ ...pet, details: parsed.data });
    }
    const requests = ([14, 28] as const).map((days) => ({
      days, pets: plans.filter((plan) => plan.days === days).map((plan) => plan.pet),
    })).filter((request) => request.pets.length);
    try {
      const originals = localStorage.getItem(PET_STORAGE_KEY);
      const quotes = localStorage.getItem(FEEDING_PLANS_KEY);
      if (!await onImport({ type: "import", profiles, requests: skipPlans ? [] : requests })) return;
      setHide(true);
      if (originals !== localStorage.getItem(PET_STORAGE_KEY) || quotes !== localStorage.getItem(FEEDING_PLANS_KEY)) {
        setWarning("La copia de este navegador cambió durante el guardado. La conservamos para que la revisés.");
        return;
      }
      savePetProfiles([]);
      localStorage.removeItem(FEEDING_PLANS_KEY);
      sessionStorage.removeItem(DRAFT_KEY);
      for (const pet of pets) sessionStorage.removeItem(`${DRAFT_KEY}.${pet.id}`);
    } catch {
      setWarning("No pudimos acceder a la copia local. Revisá el almacenamiento de este navegador.");
    }
  }
  if (warning && hide) return <p role="alert">{warning}</p>;
  if (hide || !stored.pets.length) return null;
  return <section className={styles.import}>
    <h2>¿Son parte de tu manada?</h2>
    <p>En este navegador encontramos a <strong>{stored.pets.map((pet) => pet.name).join(", ")}</strong>. Al guardar, pasaremos sus perfiles y las respuestas disponibles a tu cuenta. Se borrará la copia de invitado.</p>
    <label><input type="checkbox" checked={skipPlans} onChange={handleChoice} disabled={pending} /> Guardar los perfiles y sus respuestas sin calcular paquetes</label>
    {warning && <p role="alert">{warning}</p>}
    <div className={styles.actions}>
      <Button type="button" disabled={pending} onClick={handleImport}>{pending ? "Guardando…" : "Guardar en mi cuenta"} <ArrowRight size={18} aria-hidden="true" /></Button>
      <button type="button" className={styles.link} onClick={handleHide} disabled={pending}>Ahora no</button>
    </div>
  </section>;
}
