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
  return (
    <div
      className={styles.cluster}
      style={{ left: `${topic.x}%`, top: `${topic.y}%`, "--depth": topic.depth } as CSSProperties}
      data-active={active}
    >
      <a className={styles.node} href={`#${topic.id}`} inert={!!current} draggable={false}>
        <span>{topic.name}</span>
      </a>
      <div className={styles.group} inert={!active || !!selected}>
        <svg className={styles.lines} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M24 21 41 26 50 50 61 33 76 25 M50 50 40 69 47 82" />
        </svg>
        {topic.children.map((item, index) => (
          <a
            className={styles.satellite}
            key={item.id}
            href={`#${topic.id}/${item.id}`}
            draggable={false}
            data-selected={selected === item}
            style={{ left: `${satellites[index].x}%`, top: `${satellites[index].y}%` }}
          >
            <span>{item.name}</span>
          </a>
        ))}
      </div>
    </div>
  );
}
