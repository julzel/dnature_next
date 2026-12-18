"use client";

import { useEffect, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import styles from "./product-detail.module.css";

type Tab = { id: string; label: string; content: ReactNode };

export function ProductTabs({ tabs }: { tabs: Tab[] }) {
  const [fragment, setFragment] = useState<string | null>(null);
  const active = Math.max(0, tabs.findIndex(tab => tab.id === fragment));

  useEffect(() => {
    function readHash() { setFragment(window.location.hash.slice(1)); }
    readHash();
    window.addEventListener("hashchange", readHash);
    return () => window.removeEventListener("hashchange", readHash);
  }, []);

  function select(id: string) {
    if (window.location.hash !== "#" + id) window.history.pushState(null, "", "#" + id);
    setFragment(id);
  }

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    select(event.currentTarget.hash.slice(1));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLAnchorElement>) {
    let next = active;
    switch (event.key) {
      case "ArrowRight": next = (active + 1) % tabs.length; break;
      case "ArrowLeft": next = (active + tabs.length - 1) % tabs.length; break;
      case "Home": next = 0; break;
      case "End": next = tabs.length - 1; break;
      case " ": break;
      default: return;
    }
    event.preventDefault();
    document.getElementById("tab-" + tabs[next].id)?.focus();
    select(tabs[next].id);
  }

  return <>
    <div className={styles.sectionNav} role="tablist" aria-label="Información del producto">
      {tabs.map(({ id, label }, index) => (
        <a key={id} id={`tab-${id}`} href={`#${id}`} role="tab" aria-controls={id}
          aria-selected={active === index} tabIndex={active === index ? 0 : -1}
          onClick={handleClick} onKeyDown={handleKeyDown}>{label}</a>
      ))}
    </div>
    <div className={styles.information}>
      {tabs.map(({ id, content }, index) => (
        <div key={id} id={id} role="tabpanel" aria-labelledby={`tab-${id}`} tabIndex={0}
          hidden={fragment !== null && active !== index}>{content}</div>
      ))}
    </div>
  </>;
}
