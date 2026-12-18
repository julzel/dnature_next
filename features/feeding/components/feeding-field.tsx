import { Input } from "@/components/input";
import { useId } from "react";
import { Select } from "@/components/select";
import { BodyConditionGuide } from "./body-condition-guide";
import { feedingQuestions, type FeedingKey } from "../data/questions";
import styles from "./feeding.module.css";

export function FeedingField({ questionKey, name, value, onAnswerChange, profileSpecies, derivedAge }: { profileSpecies?: "dog" | "cat"; derivedAge?: boolean; questionKey: FeedingKey; name: string; value: string; onAnswerChange: (name: string, value: string) => void }) {
  const id = useId();
  const question = feedingQuestions[questionKey];
  const optional = questionKey === "meals";
  function handleSelection(selected: string) { onAnswerChange(name, selected); }
  if ("options" in question) {
    const select = <Select id={id} name={name} label={question.label}
      labelAction={questionKey === "body" && profileSpecies !== "cat" && <BodyConditionGuide value={value} onChoose={handleSelection} />}
      value={value} required={!optional && !profileSpecies} aria-describedby={optional ? `${id}-help` : undefined}
      onValueChange={handleSelection} options={[
        ...(optional || profileSpecies ? [{ value: "", label: optional ? "Aún no lo he definido" : "Sin registrar" }] : []),
        ...question.options.map(([value, label]) => ({ value, label })),
      ]} />;
    return optional ? <div className={styles.field}>
      {select}
      <small id={`${id}-help`}>(opcional)</small>
    </div> : select;
  }
  const recordedWeight = profileSpecies && questionKey === "weight";
  const readOnly = derivedAge && questionKey === "age";
  return <div className={styles.field}>
    <label htmlFor={id}>{question.label}</label>
    <Input id={id} name={name} type="number" inputMode="decimal" min={recordedWeight ? 0.01 : question.min} max={recordedWeight ? 200 : question.max} step="0.01" defaultValue={value} placeholder={question.placeholder} readOnly={readOnly} required={!profileSpecies || !!(recordedWeight && value)} aria-describedby={`${id}-help`} />
    <small id={`${id}-help`}>{readOnly ? "Se calcula con la fecha de nacimiento de su perfil." : recordedWeight ? "Un peso nuevo se agrega a su historia." : question.help}</small>
  </div>;
}
