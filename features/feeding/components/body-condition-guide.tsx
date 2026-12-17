import { useId, useRef, type MouseEvent } from "react";
import { ArrowRight, Check, Info } from "lucide-react";
import { Modal } from "@/components/modal";
import { SectionEyebrow } from "@/components/section-eyebrow";
import { feedingQuestions } from "../data/questions";
import { DogSilhouette } from "./dog-silhouette";
import styles from "./body-condition-guide.module.css";

const descriptions = {
  thin: "Cintura muy estrecha y abdomen muy recogido. Las costillas pueden verse.",
  ideal: "Cintura definida y abdomen recogido. Las costillas se sienten con facilidad.",
  overweight: "Cintura poco visible y abdomen redondeado. Cuesta sentir las costillas.",
};

type Props = { value: string; onChoose: (value: string) => void };

export function BodyConditionGuide({ value, onChoose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  function handleOpen() {
    dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
  }

  function handleChoose(event: MouseEvent<HTMLButtonElement>) {
    onChoose(event.currentTarget.value);
    dialog.current?.close();
  }

  return <>
    <button type="button" className={styles.info} aria-label="Guía de condición corporal" aria-haspopup="dialog" onClick={handleOpen}>
      <Info size={18} strokeWidth={1.8} aria-hidden="true" />
    </button>
    <Modal dialogRef={dialog} titleId={titleId} className={styles.guide}>
      <SectionEyebrow label="Condición corporal" />
      <h2 id={titleId}>¿Qué silueta se parece más a la de tu perro?</h2>
      <p className={styles.intro}>Miralo de pie, desde arriba y de lado. Pasá la mano suavemente sobre sus costillas.</p>
      <div className={styles.choices}>
        {feedingQuestions.body.options.map(([key, label]) => (
          <button key={key} type="button" className={styles.choice} value={key} onClick={handleChoose}
            aria-pressed={value === key} aria-describedby={`${titleId}-${key}`} aria-label={label}>
            <DogSilhouette condition={key} />
            <span className={styles.name}>
              {label}
              {value === key ? <Check size={20} aria-hidden="true" /> : <ArrowRight size={20} aria-hidden="true" />}
            </span>
            <span className={styles.description} id={`${titleId}-${key}`}>{descriptions[key]}</span>
          </button>
        ))}
      </div>
      <div className={styles.note}>
        <span>Si tenés dudas, consultá con su veterinario.</span>
        <a href="https://wsava.org/wp-content/uploads/2020/01/Body-Condition-Score-Dog.pdf" target="_blank" rel="noopener noreferrer">Guía de la WSAVA (PDF en inglés)</a>
      </div>
    </Modal>
  </>;
}
