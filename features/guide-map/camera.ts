import type { CSSProperties } from "react";
import type { Subtopic, Topic } from "./topics";

// Leave a gap around the centered subject. Longer lists use a second row on each side.
const upper = [{ x: 23, y: 28 }, { x: 74, y: 31 }];
const lower = [{ x: 28, y: 69 }, { x: 76, y: 72 }];
const first = [{ x: 30, y: 8 }, { x: 78, y: 10 }];
const last = [{ x: 22, y: 89 }, { x: 67, y: 92 }];

export function satellites(count: number) {
  const top = count > 6 ? first : count > 4 ? [{ x: 55, y: 9 }] : [];
  const bottom = count > 7 ? last : count > 5 ? [{ x: 48, y: 91 }] : [];
  return [...top, ...upper, ...lower, ...bottom];
}

const topicZoom = 3;

export function camera(topic?: Topic, item?: Subtopic) {
  const point = item && topic ? satellites(topic.children.length)[item.slot] : null;
  const zoom = point ? topicZoom * 2.5 : topic ? topicZoom : 1;
  const x = (topic?.x ?? 50) + (point ? (point.x - 50) / topicZoom : 0);
  const y = (topic?.y ?? 50) + (point ? (point.y - 50) / topicZoom : 0);
  return {
    "--topic-scale": 1 / topicZoom,
    transform: `translate(${50 - x * zoom}%, ${(point ? 10 : 50) - y * zoom}%) scale(${zoom})`,
  } as CSSProperties;
}
