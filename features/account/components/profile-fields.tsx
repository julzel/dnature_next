import { useState } from "react";
import { FeedingField } from "@/features/feeding/components/feeding-field";
import { feedingGroups } from "@/features/feeding/data/questions";
import type { PetDetails } from "@/features/feeding/lib/intake";
import type { Pet } from "../model";
import styles from "./account.module.css";

type Props = { species: Pet["species"]; hasBirthday: boolean; initial: PetDetails };

export function ProfileFields({ species, hasBirthday, initial }: Props) {
  const [values, setValues] = useState(() =>
    Object.fromEntries(Object.entries(initial).map(([key, value]) => [key, String(value ?? "")])));
  function handleSelection(name: string, value: string) {
    setValues(previous => ({ ...previous, [name]: value }));
  }

  return <>
    <p className={styles.hint}>Completá los datos que conozcás. Podés guardar el perfil sin calcular un plan.</p>
    {feedingGroups.map(group => (
      <fieldset key={group.title} className={styles.profileFields}>
        <legend>{group.title}</legend>
        {group.keys.map(key => key === "age" && hasBirthday ? null : (
          <FeedingField key={key} profileSpecies={species} questionKey={key} name={key}
            value={values[key] ?? ""} onAnswerChange={handleSelection} />
        ))}
      </fieldset>
    ))}
  </>;
}
