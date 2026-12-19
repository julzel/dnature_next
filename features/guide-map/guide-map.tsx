"use client";

import {
  useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ChangeEvent,
  type FormEvent, type KeyboardEvent,
} from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronRight, Hand, List, LocateFixed, Search, X } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { camera } from "./camera";
import { Sky } from "./sky";
import { TopicCluster } from "./topic-cluster";
import { searchTopics, topics } from "./topics";
import { useMapPan } from "./use-map-pan";
import styles from "./guide-map.module.css";

function subscribe(notify: () => void) {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
}

function currentLocation() {
  return window.location.hash.slice(1);
}

function initialLocation() {
  return "";
}

export function GuideMap() {
  const location = useSyncExternalStore(subscribe, currentLocation, initialLocation);
  const [topicId, itemId] = location.split("/");
  const topic = topics.find(({ id }) => id === topicId);
  const item = topic?.children.find(({ id }) => id === itemId);
  const next = item && topic ? topic.children[(topic.children.findIndex((child) => child === item) + 1) % topic.children.length] : null;
  const { frame, panned, resetPan, events } = useMapPan();
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const finder = useRef<HTMLDivElement>(null);
  const results = query.trim() ? searchTopics(query) : topics.map(({ id, name }) => ({ id, name, parent: "" }));
  const back = item && topic ? `#${topic.id}` : "#inicio";
  const level = item ? "detail" : topic ? "topic" : "overview";

  useEffect(() => {
    function navigate() {
      resetPan();
      setSearching(false);
      setQuery("");
      title.current?.focus({ preventScroll: true });
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, [resetPan]);

  useLayoutEffect(() => {
    if (!searching) return;
    if (topic) input.current?.focus({ preventScroll: true });
    // Keep the final result reachable above the software keyboard on mobile.
    const viewport = window.visualViewport;
    const panel = finder.current;
    if (!viewport || !panel) return;
    function fitResults() {
      if (viewport && panel) {
        const height = viewport.height + viewport.offsetTop - panel.getBoundingClientRect().top;
        panel.style.maxHeight = `${height}px`;
      }
    }
    fitResults();
    viewport.addEventListener("resize", fitResults);
    return () => {
      viewport.removeEventListener("resize", fitResults);
      panel.style.removeProperty("max-height");
    };
  }, [searching, topic]);

  function openSearch() { setSearching(true); }

  function closeSearch() {
    setSearching(false);
    setQuery("");
    trigger.current?.focus({ preventScroll: true });
  }

  function focusSearch() {
    setQuery("");
    input.current?.focus();
  }

  function changeQuery(event: ChangeEvent<HTMLInputElement>) {
    setQuery(event.currentTarget.value);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!query.trim() || !results.length) return;
    window.location.hash = results[0].id;
    closeSearch();
    resetPan();
  }

  function handleKey(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Escape") return;
    event.preventDefault();
    if (searching) closeSearch();
    else if (topic) window.location.hash = back;
    else resetPan();
  }

  return (
    <main
      ref={frame}
      className={styles.guide}
      data-level={level}
      data-searching={searching}
      data-panned={panned}
      onKeyDown={handleKey}
    >
      <Sky />
      <h1 tabIndex={-1} ref={title} className="sr-only">{item?.name ?? topic?.name ?? "Guía interactiva"}</h1>
      <header className={styles.bar}>
        {topic && !searching ? (
          <a href={back} className={styles.back}><ArrowLeft aria-hidden="true" />Atrás</a>
        ) : (
          <Link href="/" aria-label="DNAture, inicio"><Logo size={114} color="white" alt="" loading="eager" /></Link>
        )}
        <button className={styles.index} type="button" ref={trigger} onClick={searching ? closeSearch : openSearch}>
          {searching ? <X aria-hidden="true" /> : topic ? <Search aria-hidden="true" /> : <List aria-hidden="true" />}
          <span>{searching ? "Cerrar" : topic ? "Buscar" : "Índice"}</span>
        </button>
      </header>
      <div className={styles.canvas} {...events} inert={searching || !!item}>
        <div className={styles.pan}>
          <div className={styles.world} style={camera(topic, item)}>
            {topics.map((node) => <TopicCluster key={node.id} topic={node} current={topic} selected={item} />)}
          </div>
        </div>
      </div>
      <div className={styles.finder} ref={finder}>
        <form className={styles.field} role="search" onSubmit={submit}>
          <Search aria-hidden="true" />
          <input
            type="search" ref={input} value={query} onFocus={openSearch}
            onChange={changeQuery} placeholder="¿Qué querés saber?" aria-label="Buscar temas"
            autoComplete="off" enterKeyHint="search"
          />
          {(!searching || query) && (
            <button type="button" onClick={focusSearch} aria-label={query ? "Borrar búsqueda" : "Iniciar búsqueda"}>
              {query ? <X aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
            </button>
          )}
        </form>
        {searching && (
          <nav className={styles.results} aria-label="Índice de temas">
            <p role="status">{!query.trim() ? "Todos los temas" : results.length ? "Resultados" : "No encontramos ese tema. Probá con otra palabra."}</p>
            {results.map((result) => (
              <a key={result.id} href={`#${result.id}`} onClick={closeSearch}>
                <span>{result.name}{result.parent && <small>{result.parent}</small>}</span>
                <ArrowUpRight aria-hidden="true" />
              </a>
            ))}
          </nav>
        )}
      </div>
      {item && topic && next && !searching && (
        <article key={item.id} className={styles.sheet} aria-label={item.name}>
          <p className={styles.eyebrow}>{topic.name} · Demo</p>
          <p>{item.text}</p>
          <a href={`#${topic.id}/${next.id}`}>{next.name}<ChevronRight aria-hidden="true" /></a>
        </article>
      )}
      {!searching && (
        <div className={styles.bottom}>
          {topic ? (
            <a href="#inicio"><LocateFixed aria-hidden="true" />Ver todo</a>
          ) : panned ? (
            <button type="button" onClick={resetPan} aria-label="Centrar mapa"><LocateFixed aria-hidden="true" />Centrar mapa</button>
          ) : (
            <p><Hand size={19} aria-hidden="true" />Arrastrá para explorar</p>
          )}
        </div>
      )}
    </main>
  );
}
