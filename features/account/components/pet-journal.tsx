import { Button } from "@/components/button";
import { useState, type MouseEvent } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, Pencil, Plus, Trash2, Utensils } from "lucide-react";
import { PetSpeciesImage } from "@/components/pet-species-image";
import { getBreedArtwork } from "@/features/experience/data/pet-breeds";
import { PetFeedingResult } from "@/features/feeding/components/pet-feeding-result";
import { HouseholdPlanner } from "@/features/feeding/components/household-planner";
import { estimateDailyPortion } from "@/features/feeding/lib/daily-portion";
import { dailyBreakdown } from "@/features/feeding/lib/package-presentation";
import { feedingPlanDate, type SavedFeedingPlan } from "@/features/feeding/lib/saved-feeding-plans";
import { answerLabel } from "@/features/feeding/data/questions";
import { quotePet, profileAnswers, ageLabel, formatDay, today, type JournalEntry, type Kind, type Pet } from "../model";
import { PetOverview } from "./pet-overview";
import { JournalRow } from "./journal-row";
import { WeightHistory } from "./weight-history";
import styles from "./account.module.css";
import resultStyles from "@/features/feeding/components/feeding-results.module.css";

type Props = {
  householdPlans: SavedFeedingPlan[];
  pet: Pet; onProfile: () => void; onRemove: () => void; onPlan: () => void;
  onRecord: (kind: Kind, entry?: JournalEntry) => void; onErase: (entry: JournalEntry) => void;
};
const tabs = ["Perfil", "Su historia", "Salud", "Productos", "Alimentación"] as const;
const sections = {
  "Su historia": ["Diario de vida", "Anotá su primer paseo, su peso o un momento que querás recordar.", "Agregar registro"],
  Salud: ["Vacunas y expediente", "Guardá sus vacunas, consultas, tratamientos y próximos controles.", "Registrar atención"],
  Productos: ["Lo que ha probado", "Anotá qué le diste y cómo le sentó. Los artículos del carrito solo se registran si vos los elegís.", "Registrar producto"],
};

export function PetJournal({ pet, householdPlans, onProfile, onRemove, onPlan, onRecord, onErase }: Props) {
  const [tab, setTab] = useState<typeof tabs[number]>("Perfil");
  const plan = pet.plan;
  const profile = quotePet(pet);
  const estimate = !plan && profile.success ? estimateDailyPortion(profile.data) : null;
  const dailyGrams = plan?.result.dailyGrams ?? estimate?.dailyGrams;
  const withComplement = plan?.result.packages.find(pack => pack.complementDailyGrams > 0) ?? estimate;
  const weights = pet.entries.filter((item) => item.kind === "weight");
  const lastWeight = weights[0]?.title;
  const records = pet.entries.filter((item) => tab === "Su historia" || (tab === "Salud" ? ["medical", "vaccine"].includes(item.kind) : item.kind === "product"));
  const next = pet.entries.filter((item) => item.due && item.due >= today()).sort((a, b) => a.due!.localeCompare(b.due!))[0];
  function handleTab(event: MouseEvent<HTMLButtonElement>) { setTab(tabs[Number(event.currentTarget.value)]); }
  function handleNew() { onRecord(tab === "Salud" ? "vaccine" : tab === "Productos" ? "product" : "milestone"); }
  function handleEdit(entry: JournalEntry) { onRecord(entry.kind, entry); }

  return <div className={styles.journal}>
    <aside className={styles.bio} aria-label={`Perfil de ${pet.name}`}>
      <PetSpeciesImage species={pet.species} src={getBreedArtwork(pet.species, pet.breed)} size={260} alt="" animated />
      <div>
        <h2>{pet.name}</h2>
        <p>{pet.species === "cat" ? "Gato" : "Perro"} · {pet.breed}</p>
        {pet.birthday && <p>{ageLabel(pet.birthday)} · <time dateTime={pet.birthday}>{formatDay(pet.birthday)}</time></p>}
        {!pet.birthday && pet.details.age !== undefined && <p>{answerLabel("age", String(pet.details.age))}</p>}
        {lastWeight && <p><strong>{lastWeight} kg</strong> · Último registro</p>}
        {!!dailyGrams && (
          <div className={styles.portion}>
            <p><strong>{dailyGrams} g al día</strong> · Porción estimada</p>
            {withComplement && withComplement.complementDailyGrams > 0 && <p>Con complemento<br />{dailyBreakdown(withComplement)}</p>}
          </div>
        )}
        <div className={styles.tools}>
          <button className={styles.link} type="button" onClick={onProfile} aria-label={`Editar perfil de ${pet.name}`}><Pencil size={16} aria-hidden="true" /><span>Editar perfil</span></button>
          <button className="icon-button" type="button" onClick={onRemove} aria-label={`Eliminar a ${pet.name}`}><Trash2 size={17} aria-hidden="true" /></button>
        </div>
      </div>
      <WeightHistory weights={weights} />
      <Button variant="outline" className={styles.planLink} type="button" onClick={onPlan}>
        <Utensils size={18} aria-hidden="true" />{plan ? "Actualizar su plan" : "Crear su plan"} <ArrowRight size={18} aria-hidden="true" />
      </Button>
    </aside>
    <div className={styles.log}>
      <div className={styles.tabs} role="group" aria-label={`Información de ${pet.name}`}>
        {tabs.map((label, index) => <button type="button" value={index} key={label} aria-pressed={tab === label} onClick={handleTab}>{label}</button>)}
      </div>
      <div className={styles.reveal} key={tab}>
        {tab === "Perfil" ? <PetOverview pet={pet} upcoming={next} /> : tab === "Alimentación" ? <>
          <div className={styles.sectionTitle}>
            <h2>Su alimentación</h2>
            <Button compact className={styles.inline} type="button" onClick={onPlan} aria-label={plan ? "Recalcular paquetes" : "Empezar la guía"}><ArrowRight size={18} aria-hidden="true" /><span>{plan ? "Recalcular paquetes" : "Empezar la guía"}</span></Button>
          </div>
          <HouseholdPlanner key={householdPlans.map(item => item.calculatedAt).join()} plans={householdPlans} />
          {plan ? <div className={resultStyles.results}>
            <p className={styles.hint}>Datos del {feedingPlanDate.format(new Date(plan.calculatedAt))}. Si cambió su peso o su salud, actualizá el plan antes de elegir.</p>
            <PetFeedingResult plan={plan} pet={pet} answers={profileAnswers(pet)}
              savedDate={feedingPlanDate.format(new Date(plan.calculatedAt))} />
          </div> : <p className={styles.hint}>{pet.species === "dog" ? "Contanos sobre su actividad y su salud para estimar una porción y comparar opciones." : "Nuestro equipo te orienta para elegir la alimentación de tu gato."}</p>}
        </> : <>
          {next?.due && tab !== "Productos" && <p className={styles.reminder}><CalendarDays size={20} aria-hidden="true" /> Próximo control · {formatDay(next.due)} · {next.title}</p>}
          <div className={styles.sectionTitle}>
            <h2>{sections[tab][0]}</h2>
            <Button compact className={styles.inline} type="button" onClick={handleNew} aria-label={sections[tab][2]}><Plus size={18} aria-hidden="true" /><span>{sections[tab][2]}</span></Button>
          </div>
          {!records.length ? <p className={styles.hint}>{sections[tab][1]}</p> :
            <ol className={styles.entries}>{records.map((entry) => <JournalRow key={entry.id} entry={entry} onEdit={handleEdit} onDelete={onErase} />)}</ol>}
          {tab === "Productos" && <Link href="/productos" className={styles.browse}>Explorar productos <ArrowRight size={18} aria-hidden="true" /></Link>}
        </>}
      </div>
    </div>
  </div>;
}
