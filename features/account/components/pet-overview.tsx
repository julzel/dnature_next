import { answerLabel, feedingGroups, feedingQuestions } from "@/features/feeding/data/questions";
import { feedingPlanDate } from "@/features/feeding/lib/saved-feeding-plans";
import { ageLabel, formatDay, profileDetails, type JournalEntry, type Pet } from "../model";
import styles from "./account.module.css";

type Props = { pet: Pet; upcoming?: JournalEntry };

export function PetOverview({ pet, upcoming }: Props) {
  const details = profileDetails(pet);
  const plan = pet.plan;
  return <>
    <div className={styles.sectionTitle}><h2>Perfil de {pet.name}</h2></div>
    <dl className={styles.profileFacts}>
      <div><dt>Especie</dt><dd>{pet.species === "dog" ? "Perro" : "Gato"}</dd></div>
      <div><dt>Raza</dt><dd>{pet.breed}</dd></div>
      {pet.birthday && <div><dt>Fecha de nacimiento</dt><dd>{formatDay(pet.birthday)}</dd></div>}
      {upcoming?.due && <div><dt>Próximo control · {formatDay(upcoming.due)}</dt><dd>{upcoming.title}</dd></div>}
    </dl>
    {feedingGroups.map(group => (
      <section key={group.title}>
        <h3>{group.title}</h3>
        <dl className={styles.profileFacts}>
          {group.keys.map(key => (
            <div key={key}>
              <dt>{key === "age" ? "Edad" : key === "weight" ? "Peso actual" : feedingQuestions[key].label}</dt>
              <dd>{key === "age" && pet.birthday ? ageLabel(pet.birthday) :
                details[key] === undefined ? "Sin registrar" : answerLabel(key, String(details[key] ?? ""))}</dd>
            </div>
          ))}
        </dl>
      </section>
    ))}
    {plan?.result.dailyGrams != null && <p className={styles.hint}>
      Porción estimada el {feedingPlanDate.format(new Date(plan.calculatedAt))} · {plan.result.dailyGrams} g al día
    </p>}
    {plan?.result.review && <p className={styles.hint}>{plan.result.review}</p>}
  </>;
}
