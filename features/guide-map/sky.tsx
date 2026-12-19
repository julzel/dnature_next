import styles from "./guide-map.module.css";

// Repeatable positions keep the sky still through hydration and navigation.
const stars = Array.from({ length: 175 }, (_, i) => ({
  x: (i * i * 89 + i * 3659 + 102) % 761,
  y: (i * i * 199 + 337 * i + 72) % 727,
  r: [0.7, 1, 0.8, 1.25, 0.55][i % 5],
}));

export function Sky() {
  return (
    <svg className={styles.sky} width="100%" height="100%" aria-hidden="true">
      <defs>
        <pattern id="night" width="761" height="727" patternUnits="userSpaceOnUse">
          {stars.map(({ x, y, r }, i) => (
            <circle key={i} cx={x} cy={y} r={r} opacity={0.16 + (i % 8) * 0.08} fill={i % 3 ? "#bae9ff" : "#70a6da"} />
          ))}
          <path d="M80 124l1 4 4 1-4 1-1 4-1-4-4-1 4-1zm510 429 1 5 5 1-5 1-1 5-1-5-5-1 5-1zM292 397l1 3 3 1-3 1-1 3-1-3-3-1 3-1zM667 176l1 6 5 1-5 1-1 6-1-6-5-1 5-1zm-521 260 1 4 4 1-4 1-1 4-1-4-4-1 4-1z" fill="#92c8df" opacity=".72" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#night)" />
    </svg>
  );
}
