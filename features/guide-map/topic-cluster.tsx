import type { CSSProperties } from "react";
import { satellites } from "./camera";
import type { Subtopic, Topic } from "./topics";
import styles from "./guide-map.module.css";

type ClusterProps = {
  topic: Topic;
  current?: Topic;
  selected?: Subtopic;
};

export function TopicCluster({ topic, current, selected }: ClusterProps) {
  const active = current === topic;
  const points = satellites(topic.children.length);
  return (
    <div
      className={styles.cluster}
      style={{ left: `${topic.x}%`, top: `${topic.y}%`, "--depth": topic.depth } as CSSProperties}
      data-active={active}
    >
      <a className={styles.node} href={`#${topic.id}`} inert={!!current} aria-hidden={!!current} draggable={false}>
        <span>{topic.name}</span>
      </a>
      <div className={styles.group} inert={!active || !!selected} aria-hidden={!active || !!selected}>
        {topic.children.map((item, index) => (
          <a
            className={styles.satellite}
            key={item.id}
            href={`#${topic.id}/${item.id}`}
            draggable={false}
            data-selected={active && selected?.slot === index}
            style={{ left: `${points[index].x}%`, top: `${points[index].y}%` }}
          >
            <span>
              {topic.path && !selected && <small>{index + 1}. </small>}
              {active && selected?.slot === index ? selected.name : item.name}
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}
