"use client";

import { Button } from "@/components/button";
import { Select } from "@/components/select";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Plus } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ChangeEvent } from "react";
import type { PetProfile } from "@/features/experience/data/pet-profiles";
import { feedingGroups, type FeedingKey, type FeedingAnswers } from "../data/questions";
import { feedingPayload, missingGroup, readFeedingDraft } from "../lib/feeding-draft";
import { DRAFT_KEY, feedingPetSchema, quoteRequestSchema, type QuoteRequest } from "../lib/intake";
import { answersFromPlans, plansFromQuote, reusablePlan, type SavedFeedingPlan } from "../lib/saved-feeding-plans";
import { PetFeedingFields } from "./pet-feeding-fields";
import { FeedingResults } from "./feeding-results";
import { FeedingWelcome } from "./feeding-welcome";
import { FeedingPetSidebar } from "./feeding-pet-sidebar";
import { FeedingStepNav } from "./feeding-step-nav";
import { FeedingReview } from "./feeding-review";
import styles from "./feeding.module.css";

type Props = {
  pets: PetProfile[];
  savedPlans: SavedFeedingPlan[];
  onSave?: (plans: SavedFeedingPlan[]) => void;
  account?: {
    initial: FeedingAnswers;
    derivedAge: boolean;
    save: (values: FeedingAnswers, keys: readonly FeedingKey[]) => Promise<boolean>;
    quote: (days: QuoteRequest["days"]) => Promise<void>;
  };
  onAddPet?: () => void;
  onShowPets: () => void;
  fromDashboard: boolean;
};

export function FeedingWorkflow({ pets, savedPlans, onSave, onAddPet, onShowPets, fromDashboard, account }: Props) {
  const Heading = fromDashboard ? "h3" : "h1";
  const flow = pets.flatMap((pet, petIndex) => (pet.species === "dog" ? feedingGroups : [feedingGroups[0]]).map((_, group) => ({ petIndex, group })));
  const draftKey = fromDashboard ? `${DRAFT_KEY}.${pets[0].id}` : DRAFT_KEY;
  const [initialPlan] = useState(() => fromDashboard ? savedPlans.find((plan) => plan.pet.id === pets[0].id) : undefined);
  const [saved] = useState(() => {
    if (account) return { values: account.initial, step: 0, error: "" };
    const scoped = readFeedingDraft(pets, draftKey);
    // Appending a pet turns the previous review step into the new pet’s first step.
    if (!fromDashboard && scoped.step < 0 && pets.length > 1 && !scoped.error) {
      const previous = readFeedingDraft(pets.slice(0, -1));
      if (previous.step === flow.findIndex(item => item.petIndex === pets.length - 1)) return previous;
    }
    if (!fromDashboard || initialPlan || scoped.step >= 0 || scoped.error) return scoped;
    // A pet added to an existing group can still have answers in the original group draft.
    return { ...readFeedingDraft(pets), step: 0 };
  });
  const [answers, setAnswers] = useState(() => ({
    days: String(initialPlan?.days ?? 28),
    ...Object.fromEntries(pets.filter(pet => pet.species === "dog").flatMap(pet => [
      [`${pet.id}.health`, "healthy"],
      [`${pet.id}.allergyStatus`, "no"],
      [`${pet.id}.goal`, "wellness"],
      [`${pet.id}.meals`, "1"],
    ])),
    ...answersFromPlans(initialPlan ? [initialPlan] : []),
    ...saved.values,
  }));
  // Do not persist suggested answers as health facts before the owner reviews them.
  const confirmed = useRef(new Set(Object.keys(saved.values)));
  const [step, setStep] = useState(() => saved.step >= 0 ? Math.min(saved.step, flow.length) : initialPlan ? flow.length : fromDashboard ? 0 : -1);
  const [refreshPrices, setRefreshPrices] = useState(false);
  const [reviewIndex, setReviewIndex] = useState(() => flow[step]?.petIndex ?? 0);
  const [editingReview, setEditingReview] = useState(false);
  const [error, setError] = useState("");
  const [storageError, setStorageError] = useState(saved.error);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ plans: SavedFeedingPlan[]; freshIds: string[] } | null>(null);
  const [editedPetId, setEditedPetId] = useState<string>();
  const heading = useRef<HTMLHeadingElement>(null);
  const stepForm = useRef<HTMLFormElement>(null);
  const controller = useRef<AbortController | null>(null);
  const focusRequested = useRef(false);
  const current = flow[step];
  const pet = current ? pets[current.petIndex] : undefined;
  const reviewing = step === flow.length;
  const changed = !!account || reviewing && pets.some((pet) => {
    const parsed = feedingPetSchema.safeParse(feedingPayload(pet, answers));
    return !parsed.success || !reusablePlan(parsed.data, savedPlans);
  });

  const needsQuote = changed || refreshPrices;
  function handleRefresh(event: ChangeEvent<HTMLInputElement>) { setRefreshPrices(event.target.checked); }

  useEffect(function cancelOnLeave() { return () => controller.current?.abort(); }, []);
  useEffect(function focusStep() {
    if (focusRequested.current) {
      const focusTarget = heading.current ?? stepForm.current;
      focusTarget?.focus({ preventScroll: true });
      focusTarget?.scrollIntoView({ block: "start", behavior: "instant" });
      focusRequested.current = false;
    }
  }, [step, result]);

  function persist(values: FeedingAnswers, nextStep: number) {
    if (account) return;
    const draft: FeedingAnswers = { ...values, _step: String(nextStep) };
    for (const profile of pets) {
      draft[`${profile.id}._identity`] = JSON.stringify(profile);
      for (const key of feedingGroups[2].keys) {
        const name = `${profile.id}.${key}`;
        if (!confirmed.current.has(name)) delete draft[name];
      }
    }
    try { sessionStorage.setItem(draftKey, JSON.stringify(draft)); setStorageError(""); }
    catch { setStorageError("Podés continuar, pero este navegador no permite guardar las respuestas al recargar."); }
  }
  function goTo(next: number) {
    setError(""); focusRequested.current = true;
    setStep(next); persist(answers, next);
  }
  function handleAnswers(event: FormEvent<HTMLFormElement>) {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement) || !target.name) return;
    handleAnswerChange(target.name, target.value);
  }
  function handleAnswerChange(name: string, value: string) { confirmed.current.add(name); const updated = { ...answers, [name]: value }; setAnswers(updated); persist(updated, step); }
  function handleDays(value: string) { handleAnswerChange("days", value); }
  function handleStart() { goTo(0); }
  function handlePrevious() {
    if (fromDashboard && editingReview) { setEditingReview(false); goTo(flow.length); return; }
    if ((account || fromDashboard) && step === 0) { onShowPets(); return; }
    goTo(Math.max(-1, step - 1));
  }
  async function handleNext(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !pet) return;
    for (const key of feedingGroups[current.group].keys) confirmed.current.add(`${pet.id}.${key}`);
    const next = editingReview ? flow.length : step + 1;
    if (account && pet?.species === "dog") {
      const keys = next === flow.length ? feedingGroups.flatMap(group => group.keys) : feedingGroups[current.group].keys;
      setPending(true);
      try {
        if (!await account.save(answers, keys)) return;
      } finally { setPending(false); }
    }
    goTo(next);
    setEditingReview(false);
  }
  function handleEdit(petIndex: number, group: number) { if (reviewing) setEditingReview(true); goTo(flow.findIndex((item) => item.petIndex === petIndex && item.group === group)); }
  function handlePetSelect(petIndex: number) { handleEdit(petIndex, Math.max(0, missingGroup(pets[petIndex], answers) ?? 0)); }
  function handleGroupSelect(group: number) { if (current) handleEdit(current.petIndex, group); }
  function handleReturnToReview() { setResult(null); goTo(flow.length); }
  function handleEditAllergies(petId: string) {
    const allergyGroup = feedingGroups.findIndex(({ keys }) => keys.some((key) => key === "allergyStatus"));
    setEditedPetId(petId);
    setResult(null);
    handleEdit(pets.findIndex(({ id }) => id === petId), allergyGroup);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    for (let index = 0; index < pets.length; index++) {
      const group = missingGroup(pets[index], answers);
      if (group !== null) { handleEdit(index, Math.max(0, group)); setError(`Completá los datos de ${pets[index].name} para continuar.`); return; }
    }
    const parsed = quoteRequestSchema.safeParse({ days: Number(answers.days ?? "28"), pets: pets.map((item) => feedingPayload(item, answers)) });
    if (!parsed.success) { setError("Revisá las respuestas y la duración de los paquetes para continuar."); return; }
    if (account) {
      setError("");
      setPending(true);
      try { await account.quote(parsed.data.days); }
      finally { setPending(false); }
      return;
    }
    const plans = new Map<string, SavedFeedingPlan>();
    const unquoted = parsed.data.pets.filter((pet) => {
      const saved = reusablePlan(pet, savedPlans);
      if (!saved || refreshPrices || saved.days !== parsed.data.days) return true;
      plans.set(pet.id, saved);
      return false;
    });

    function finishQuote(freshPlans: SavedFeedingPlan[]) {
      for (const plan of freshPlans) plans.set(plan.pet.id, plan);
      const ordered = pets.map((pet) => plans.get(pet.id)!);
      onSave?.(ordered);
      if (fromDashboard) return;
      focusRequested.current = true;
      setResult({ plans: ordered, freshIds: freshPlans.map((plan) => plan.pet.id) });
    }

    persist(answers, step);
    setError("");
    if (!unquoted.length) { finishQuote([]); return; }
    setPending(true);
    controller.current?.abort();
    const request = new AbortController(); controller.current = request;
    try {
      const response = await fetch("/api/feeding/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ days: parsed.data.days, pets: unquoted }), signal: request.signal });
      const value = await response.json();
      if (!response.ok) throw new Error(value.message || "No pudimos calcular los paquetes. Intentá de nuevo.");
      if (request.signal.aborted) return;
      finishQuote(plansFromQuote(value, unquoted));
    } catch (failure) {
      if (!request.signal.aborted) setError(failure instanceof Error ? failure.message : "No pudimos calcular los paquetes. Intentá de nuevo.");
    } finally { if (!request.signal.aborted) setPending(false); }
  }

  return <div className={fromDashboard ? styles.drawerFlow : undefined}>
    {step === -1 && !result ? <FeedingWelcome headingRef={heading} pets={pets} onStart={handleStart} /> : result ? <FeedingResults guest plans={result.plans} freshIds={result.freshIds} pets={pets} answers={answers} headingRef={heading} onEdit={handleReturnToReview} onEditAllergies={handleEditAllergies} initialPetId={editedPetId} onShowPets={onShowPets} /> : reviewing ? <>
      {!fromDashboard && <p className={styles.kicker}>Cada detalle cuenta</p>}
      <Heading tabIndex={-1} ref={heading}>{fromDashboard ? "Revisá sus datos" : "Así es tu manada."}</Heading>
      {!fromDashboard && <p>Revisá sus datos. Estamos a un paso de conocer su porción y sus paquetes.</p>}
      <form onSubmit={handleSubmit} onChange={handleAnswers} aria-label="Revisar datos y preparar paquetes" aria-busy={pending}>
        <fieldset disabled={pending} className={styles.formFields}><legend className="sr-only">Revisión de tus mascotas</legend>
          <FeedingReview pets={pets} active={reviewIndex} onSelect={setReviewIndex} answers={answers} onEdit={handleEdit} />
          <div className={styles.reviewFinish}>
            {!changed && <label className={styles.refresh}><input type="checkbox" checked={refreshPrices} onChange={handleRefresh} />Actualizar precios o cambiar la duración</label>}
            {needsQuote && <Select className={styles.period} label="Duración del paquete" name="days" value={answers.days ?? "28"} onValueChange={handleDays} options={[{ value: "14", label: "14 días" }, { value: "28", label: "28 días" }]} />}
            <p>{needsQuote ? "Las porciones son estimaciones. Si hay crecimiento, una condición de salud o alergias, te orientaremos hacia una revisión individual." : "Tu propuesta guardada se conserva si los datos que influyen en su alimentación siguen iguales."}</p>
            <Button type="submit">{pending ? "Preparando sus paquetes…" : fromDashboard ? (needsQuote ? "Guardar y estimar porción" : "Guardar datos de alimentación") : needsQuote ? "Estimar porción y ver paquetes" : "Guardar y ver propuesta"}<ArrowRight size={20} aria-hidden="true" /></Button>
            {onAddPet && <div className={styles.addAnother}>
              <Button variant="outline" type="button" onClick={onAddPet}><Plus size={18} aria-hidden="true" />Agregar otra mascota</Button>
            </div>}
          </div>
        </fieldset>
      </form>
    </> : pet && current ? <div className={styles.journey} inert={pending} aria-busy={pending}>
      {!fromDashboard && <FeedingPetSidebar pets={pets} petIndex={current.petIndex} answers={answers} onSelect={handlePetSelect} />}
      <div className={styles.questionPane}>
        {pet.species === "dog" && <FeedingStepNav group={current.group} onSelect={handleGroupSelect} />}
        <div className={styles.stepContent} key={`${pet.id}-${current.group}`}>
          {pet.species === "cat" && <>
            {!fromDashboard && <p className={styles.kicker}>{pet.name} · Atención personalizada</p>}
            <Heading tabIndex={-1} ref={heading}>Un camino para {pet.name}</Heading>
            <p className={styles.stepIntro}>Cada especie tiene necesidades distintas. Nuestro equipo te acompañará para definir la alimentación de tu gato; la estimación automática de esta visita es para perros.</p>
          </>}
          <form ref={stepForm} tabIndex={-1} onSubmit={handleNext} onChange={handleAnswers} aria-label={pet.species === "dog" ? `${feedingGroups[current.group].title} · ${pet.name}` : `Datos de ${pet.name}`}>
            {pet.species === "dog" && <PetFeedingFields derivedAge={account?.derivedAge} onAnswerChange={handleAnswerChange} pet={pet} group={current.group} answers={answers} />}
            <div className={styles.actions}>
              <Button variant="ghost" compact className={styles.backButton} type="button" onClick={handlePrevious} aria-label="Volver al paso anterior"><ArrowLeft size={20} aria-hidden="true" /><span>Volver</span></Button>
              <Button type="submit">{editingReview ? "Guardar y revisar" : step + 1 === flow.length ? "Revisar sus datos" : flow[step + 1].petIndex !== current.petIndex ? `Continuar con ${pets[flow[step + 1].petIndex].name}` : "Continuar"}<ArrowRight size={20} aria-hidden="true" /></Button>
            </div>
          </form>
        </div>
        {!account && !fromDashboard && <Link href="/#experiencia-personalizada" className={styles.quietLink}>Editar o agregar mascotas</Link>}
      </div>
    </div> : null}
    <p role="status" aria-live="polite" className={styles.status}>{pending ? reviewing ? "Estamos calculando con los precios y las existencias actuales." : "Guardando el perfil…" : storageError}</p>
    {error && <p role="alert" className={styles.notice}>{error}</p>}
  </div>;
}
