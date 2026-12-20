import { ArrowUpRight, ChevronRight } from "lucide-react";
import { FaqContent } from "@/features/faq/components/faq-content";
import { byId, type Subtopic, type Topic } from "./topics";
import styles from "./guide-map.module.css";

export function GuideAnswer({ item, topic }: { item: Subtopic; topic: Topic }) {
  const next = topic.path ? topic.children[item.slot + 1] : undefined;
  const related = item.related.filter((id) => id !== next?.id);
  return (
    <article className={styles.sheet} aria-labelledby="guide-question" tabIndex={0}>
      <div className={styles.reading}>
        <p className={styles.eyebrow}>
          {topic.label}{topic.path && ` · ${item.slot + 1} de ${topic.children.length}`}
        </p>
        <h2 id="guide-question">{item.label}</h2>
        <FaqContent question={item.question} />
        {next && (
          <a className={styles.next} href={`#${topic.id}/${next.id}`}>
            <span><small>Siguiente paso</small>{next.label}</span><ChevronRight aria-hidden="true" />
          </a>
        )}
        {related.length > 0 && (
          <nav className={styles.related} aria-label="Preguntas relacionadas">
            <h3>También te puede servir</h3>
            {related.map((id) => {
              const other = byId.get(id)!;
              return (
                <a key={id} href={`#${other.topicId}/${id}`}>
                  {other.label}<ArrowUpRight aria-hidden="true" />
                </a>
              );
            })}
          </nav>
        )}
      </div>
    </article>
  );
}
