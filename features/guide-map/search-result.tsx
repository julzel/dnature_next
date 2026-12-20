import { ArrowUpRight, Sparkle } from "lucide-react";
import { useLayoutEffect, useRef, type CSSProperties } from "react";
import type { Result } from "./search";
import styles from "./guide-map.module.css";

type Props = {
  result: Result;
  position: number;
  selected: boolean;
  onChoose: (id: string) => void;
};

export function SearchResult({ result, position, selected, onChoose }: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  const previous = useRef<number | null>(null);

  // Keep the same question in sight when more letters change its rank.
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const top = node.offsetTop;
    const delta = previous.current === null ? 0 : previous.current - top;
    previous.current = top;
    if (!delta || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const animation = node.animate(
      [{ transform: `translateY(${delta}px)` }, { transform: "translateY(0)" }],
      { duration: 260, easing: "cubic-bezier(.2,.7,.2,1)" },
    );
    return () => animation.cancel();
  }, [position]);

  function choose() { onChoose(result.id); }

  return (
    <button
      ref={ref} role="option" id={`suggestion-${position}`} type="button"
      aria-selected={selected} tabIndex={-1} onClick={choose}
      style={{ "--order": position } as CSSProperties}
    >
      <Sparkle aria-hidden="true" className={styles.spark} fill="currentColor" />
      <span><small>{result.parent}</small>{result.name}</span>
      <ArrowUpRight aria-hidden="true" />
    </button>
  );
}
