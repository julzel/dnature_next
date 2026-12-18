import { Button } from "@/components/button";
import type { MouseEvent } from "react";
import { Pencil } from "lucide-react";
import type { PetProfile } from "@/features/experience/data/pet-profiles";
import { FeedingReviewIdentity } from "./feeding-review-identity";
import { answerLabel, feedingGroups, feedingQuestions, type FeedingAnswers } from "../data/questions";
import styles from "./feeding.module.css";

export function FeedingPetReview({ pet, index, answers, onEdit, tabbed = false }: { tabbed?: boolean; pet: PetProfile; index: number; answers: FeedingAnswers; onEdit: (petIndex: number, group: number) => void }) {
  function handleEdit(event: MouseEvent<HTMLButtonElement>) { onEdit(index, Number(event.currentTarget.dataset.group)); }
  return <article className={styles.reviewPet} aria-label={`Información de ${pet.name}`}>
    {!tabbed && <FeedingReviewIdentity pet={pet} answers={answers} />}
    {pet.species === "cat" ? <p className={styles.notice}>Para {pet.name}, nuestro equipo te ayudará a definir su alimentación. La estimación automática es para perros.</p> : <div className={styles.reviewGroups}>{feedingGroups.map((group, groupIndex) => <section key={group.title}>
      <div className={styles.reviewGroupTitle}><h3>{group.title}</h3><Button variant="ghost" compact className={styles.editButton} type="button" data-group={groupIndex} onClick={handleEdit} aria-label={`Editar ${group.title.toLowerCase()} de ${pet.name}`}><Pencil size={18} aria-hidden="true" /><span>Editar</span></Button></div>
      <dl>{group.keys.map((key) => <div key={key}><dt>{feedingQuestions[key].label}</dt><dd data-missing={!answers[`${pet.id}.${key}`] && key !== "meals" || undefined}>{answerLabel(key, answers[`${pet.id}.${key}`])}</dd></div>)}</dl>
    </section>)}</div>}
  </article>;
}
