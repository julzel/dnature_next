"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { ArrowLeft, Hand, List, LocateFixed, Search, X } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { camera } from "./camera";
import { GuideAnswer } from "./guide-answer";
import { GuideSearch } from "./guide-search";
import { Sky } from "./sky";
import { TopicCluster } from "./topic-cluster";
import { getItem, overview, topics } from "./topics";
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
  const item = getItem(topic, itemId);
  const { frame, panned, resetPan, events } = useMapPan();
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const back = item && topic ? `#${topic.id}` : "#inicio";
  const level = item ? "detail" : topic ? "topic" : "overview";
  const clusters = topic && !overview.includes(topic) ? [...overview, topic] : overview;

  useEffect(() => {
    function navigate() {
      resetPan();
      setSearching(false);
      if (!currentLocation() || currentLocation() === "inicio") setQuery("");
      title.current?.focus({ preventScroll: true });
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, [resetPan]);

  function openSearch() { setSearching(true); }

  function closeSearch() {
    setSearching(false);
    setQuery("");
    trigger.current?.focus({ preventScroll: true });
  }

  function chooseResult(id: string) {
    setSearching(false);
    resetPan();
    title.current?.focus({ preventScroll: true });
    window.location.hash = id;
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
      <h1 tabIndex={-1} ref={title} className="sr-only">{item?.label ?? topic?.label ?? "Guía interactiva"}</h1>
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
      <div className={styles.canvas} {...events} inert={searching || !!item} aria-hidden={searching || !!item}>
        <div className={styles.pan}>
          <div className={styles.world} style={camera(topic, item)}>
            {clusters.map((node) => <TopicCluster key={node.id} topic={node} current={topic} selected={item} />)}
          </div>
        </div>
      </div>
      <GuideSearch
        searching={searching} query={query} onQuery={setQuery}
        onOpen={openSearch} onChoose={chooseResult}
      />
      {item && topic && !searching && <GuideAnswer key={item.id} topic={topic} item={item} />}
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
