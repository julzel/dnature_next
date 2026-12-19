import type { CSSProperties } from "react";
import type { Subtopic, Topic } from "./topics";

export const satellites = [
  { x: 24, y: 21 },
  { x: 76, y: 25 },
  { x: 47, y: 82 },
];

const topicZoom = 3;

export function camera(topic?: Topic, item?: Subtopic) {
  const point = item && topic ? satellites[topic.children.findIndex((child) => child === item)] : null;
  const zoom = point ? topicZoom * 2.5 : topic ? topicZoom : 1;
  const x = (topic?.x ?? 50) + (point ? (point.x - 50) / topicZoom : 0);
  const y = (topic?.y ?? 50) + (point ? (point.y - 50) / topicZoom : 0);
  return {
    "--topic-scale": 1 / topicZoom,
    transform: `translate(${50 - x * zoom}%, ${(point ? 26 : 50) - y * zoom}%) scale(${zoom})`,
  } as CSSProperties;
}
