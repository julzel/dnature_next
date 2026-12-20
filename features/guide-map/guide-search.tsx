import { useLayoutEffect, useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from "react";
import { ArrowRight, Search, X } from "lucide-react";
import { completionFor, index, searchTopics } from "./search";
import { SearchResult } from "./search-result";
import styles from "./guide-map.module.css";

type Props = {
  searching: boolean;
  query: string;
  onQuery: (query: string) => void;
  onOpen: () => void;
  onChoose: (id: string) => void;
};

export function GuideSearch({ searching, query, onQuery, onOpen, onChoose }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [cursor, setCursor] = useState(0);
  const typed = !!query.trim();
  const results = typed ? searchTopics(query) : index;
  const active = Math.min(cursor, results.length - 1);
  const suffix = completionFor(query, results[active]);

  useLayoutEffect(() => {
    if (!searching) return;
    input.current?.focus({ preventScroll: true });
    const viewport = window.visualViewport;
    const finder = panel.current;
    if (!viewport || !finder) return;
    function resize() {
      if (finder && viewport) {
        const keyboard = window.innerHeight - viewport.height - viewport.offsetTop;
        finder.style.setProperty("--keyboard", `${Math.max(keyboard, 0)}px`);
      }
    }
    resize();
    viewport.addEventListener("resize", resize);
    viewport.addEventListener("scroll", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", resize);
      finder.style.removeProperty("--keyboard");
    };
  }, [searching]);

  useLayoutEffect(() => {
    if (!searching || !list.current) return;
    if (active <= 0) list.current.scrollTop = 0;
    else list.current.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active, searching, query]);

  function changeQuery(event: ChangeEvent<HTMLInputElement>) {
    setCursor(0);
    onQuery(event.currentTarget.value);
  }

  function reset() {
    setCursor(0);
    onQuery("");
    input.current?.focus({ preventScroll: true });
  }

  function choose(id: string) {
    setCursor(0);
    onChoose(id);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (results[active]) choose(results[active].id);
  }

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || !results.length) return;
    if (event.key === "ArrowRight" && suffix && event.currentTarget.selectionStart === query.length) {
      event.preventDefault();
      setCursor(0);
      onQuery(query + suffix);
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const step = event.key === "ArrowDown" ? 1 : -1;
    setCursor((active + step + results.length) % results.length);
  }

  const status = !typed ? "Recorridos y temas" : results.length === 0 ? "No encontramos coincidencias"
    : results.length === 1 ? "Una sugerencia" : `${results.length} sugerencias`;

  return (
    <div className={styles.finder} ref={panel}>
      <form className={styles.field} role="search" onSubmit={submit}>
        <Search aria-hidden="true" />
        <div className={styles.inputLine}>
          {suffix && (
            <span aria-hidden="true" className={styles.prediction}>
              <span>{query}</span>{suffix}
            </span>
          )}
          <input
            type="search" role="combobox" ref={input} value={query} onFocus={onOpen}
            onChange={changeQuery} onKeyDown={handleKey}
            placeholder="¿Qué querés saber?" aria-label="Buscar en la guía"
            aria-expanded={searching} aria-autocomplete="both"
            aria-controls={searching ? "guide-results" : undefined}
            aria-activedescendant={searching && active >= 0 ? `suggestion-${active}` : undefined}
            autoComplete="off" enterKeyHint="search"
          />
        </div>
        {(!searching || query) && (
          <button type="button" onClick={reset} aria-label={query ? "Borrar búsqueda" : "Iniciar búsqueda"}>
            {query ? <X aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
          </button>
        )}
      </form>
      {searching && (
        <div className={styles.suggestions} data-typed={typed}>
          <p role="status" className={styles.status}>{status}</p>
          <div role="listbox" id="guide-results" aria-label="Sugerencias" className={styles.results} ref={list}>
            {results.map((result, i) => (
              <SearchResult key={result.id} result={result} position={i} selected={active === i} onChoose={choose} />
            ))}
          </div>
          {!results.length && (
            <div className={styles.empty}>
              <p>Probá con «porciones», «envíos» o «descongelar».</p>
              <button type="button" onClick={reset}>Explorar todos los temas <ArrowRight aria-hidden="true" /></button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
