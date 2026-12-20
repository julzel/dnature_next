import { Plus } from "lucide-react";
import { FaqContent } from "./faq-content";
import type faq from "../data/faq.json";
import { FaqAnswerLink } from "./faq-answer-link";
import styles from "./faq.module.css";

type Question = (typeof faq.questions)[number];

export function FaqQuestion({ question, ready }: { question: Question; ready: boolean }) {
  return (
    <details id={`pregunta-${question.id}`} className={styles.question}>
      <summary>
        <span>{question.question}</span>
        <Plus className={styles.plus} size={24} strokeWidth={1.5} aria-hidden="true" />
      </summary>
      <div className={styles.reveal}>
        <FaqContent question={question}>
          <FaqAnswerLink id={question.id} ready={ready} />
        </FaqContent>
      </div>
    </details>
  );
}
