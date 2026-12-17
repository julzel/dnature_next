import { formatDay, type JournalEntry } from "../model";
import styles from "./account.module.css";

export function WeightHistory({ weights }: { weights: JournalEntry[] }) {
  if (weights.length < 2) return null;
  const points = weights.slice(0, 12).reverse();
  const values = points.map((item) => Number(item.title));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const change = +(values.at(-1)! - values[0]).toFixed(2);
  const times = points.map((item) => Date.parse(item.date));
  const duration = times.at(-1)! - times[0];
  const coords = values.map((value, index) => ({
    x: 6 + 288 * (duration ? (times[index] - times[0]) / duration : index / (values.length - 1)),
    y: min === max ? 36 : 64 - 56 * (value - min) / (max - min),
  }));
  return <figure className={styles.chart}>
    <figcaption>Últimos {points.length} pesos · {change > 0 && "+"}{change} kg desde el {formatDay(points[0].date)}</figcaption>
    <svg viewBox="0 0 300 72" role="img" aria-label={`Evolución de peso en kg, en orden cronológico. ${values.join(", ")}`}>
      <polyline fill="none" stroke="currentColor" strokeWidth="2" points={coords.map(({ x, y }) => x + "," + y).join(" ")} />
      {coords.map(({ x, y }, index) => <circle key={points[index].id} cx={x} cy={y} r="4" fill={index === coords.length - 1 ? "var(--dn-brand-orange)" : "var(--dn-brand-teal)"} stroke="currentColor">
        <title>{formatDay(points[index].date)} · {values[index]} kg</title>
      </circle>)}
    </svg>
  </figure>;
}
