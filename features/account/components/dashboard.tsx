"use client";

import { Button } from "@/components/button";
import {rememberPetImport,refreshCart} from "@/features/cart/lib/cart-store";
import commerceStyles from "@/features/orders/components/commerce.module.css";
import Link from "next/link";
import Image from "next/image";
import { useRef, useState, type MouseEvent } from "react";
import { ArrowLeft, Heart, LogOut, Plus, Trash2, UserRound } from "lucide-react";
import { Drawer } from "@/components/drawer";
import { SectionEyebrow } from "@/components/section-eyebrow";
import { PetProfileEditor } from "@/features/experience/components/pet-profile-editor";
import { MAX_PETS } from "@/features/experience/data/pet-profiles";
import { FeedingWorkflow } from "@/features/feeding/components/feeding-workflow";
import { FeedingResults } from "@/features/feeding/components/feeding-results";
import type { FeedingAnswers, FeedingKey } from "@/features/feeding/data/questions";
import type { QuoteRequest } from "@/features/feeding/lib/intake";
import feeding from "@/features/feeding/components/feeding.module.css";
import { submitAuth } from "../auth-client";
import { parseDetails, quotePet, profileAnswers, profileDetails, petIdentity, type Household, type Customer, type Command, type Kind, type JournalEntry } from "../model";
import { saveChange } from "../server/actions";
import { CustomerForm } from "./customer-form";
import { PetJournal } from "./pet-journal";
import { JournalForm } from "./journal-form";
import { ImportPets } from "./import-pets";
import styles from "./account.module.css";

type Panel = "customer" | "new" | "profile" | "record" | "remove" | "erase";
type Props = { commerce?:boolean;staff?:boolean;customer: Customer; initial: Household };

export function Dashboard({ customer, initial, commerce, staff }: Props) {
  const [user, setUser] = useState(customer);
  const [data, setData] = useState(initial);
  const [selected, setSelected] = useState(initial.pets[0]?.id);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [kind, setKind] = useState<Kind>("milestone");
  const [entry, setEntry] = useState<JournalEntry>();
  const [view, setView] = useState<"home" | "guide" | "result">("home");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const { pets } = data;
  const pet = pets.find((item) => item.id === selected) ?? pets[0];
  const titles = {
    customer: "Mi perfil", new: "Agregar mascota", profile: `Editar a ${pet?.name}`,
    record: entry ? "Editar registro" : `Nuevo registro de ${pet?.name}`, remove: `¿Eliminar a ${pet?.name}?`, erase: "¿Eliminar el registro?",
  };

  function open(next: Panel) { setNotice(""); setError(""); setPanel(next); }
  function handleClose() { setPanel(null); setError(""); }
  function handleCustomer() { open("customer"); }
  function handleNew() { open("new"); }
  function handleProfile() { open("profile"); }
  function handleRemove() { open("remove"); }
  function handleRecord(type: Kind, item?: JournalEntry) { setKind(type); setEntry(item); open("record"); }
  function handleErase(item: JournalEntry) { setEntry(item); open("erase"); }
  function handleSavedCustomer(next: Customer) { setUser(next); handleClose(); setNotice("Guardamos tus datos."); }
  function handleSelect(event: MouseEvent<HTMLButtonElement>) { setSelected(event.currentTarget.value); setError(""); setNotice(""); }
  function navigate(next: typeof view) {
    setView(next);
    setError("");
    setNotice("");
    requestAnimationFrame(function focusPage() {
      window.scrollTo({ top: 0, behavior: "instant" });
      document.querySelector<HTMLElement>("#contenido h1")?.focus({ preventScroll: true });
    });
  }
  function handleGuide() { navigate("guide"); }
  function handleReturn() { navigate("home"); }
  function handleAddAnother() { setView("home"); handleNew(); }

  async function change(command: Command, message: string) {
    if (pending) return false;
    setPending(true);
    setError("");
    setNotice("");
    try {
      const result = await saveChange(user.id, data.revision, command);
      if ("error" in result) { setError(result.error); return false; }
      if (command.type === "import" || (command.type === "profile" && !command.id)) setSelected(result.data.pets[pets.length].id);
      if (commerce && command.type === "import") {
        try {
          rememberPetImport(user.id,command.profiles.map((profile,index)=>[profile.id,result.data.pets[pets.length+index].id]));
        } catch {
          message += " Podés asignar los productos a cada mascota después de comprar.";
        }
      }
      if(commerce && command.type==="remove") await refreshCart();
      setData(result.data);
      setPanel(null);
      setNotice(message);
      return true;
    } catch {
      setError("Perdimos la conexión. Revisá los datos antes de volver a guardar.");
      return false;
    } finally { setPending(false); }
  }
  function handleImport(command: Command) { return change(command, "Guardamos tu manada en esta cuenta."); }
  function handleSavePet(profile: Extract<Command, { type: "profile" }>["profile"]) {
    void change({ type: "profile", profile, id: panel === "profile" ? pet.id : undefined }, "Perfil guardado.");
  }
  function handleSaveEntry(item: JournalEntry) { void change({ type: "record", id: pet.id, entry: item }, "Registro guardado en su historia."); }
  function handleDelete() {
    if (panel === "erase" && entry) void change({ type: "erase", id: pet.id, entryId: entry.id }, "Registro eliminado.");
    if (panel === "remove") void change({ type: "remove", id: pet.id }, "Perfil eliminado.");
  }
  async function handleProgress(values: FeedingAnswers, keys: readonly FeedingKey[]) {
    const parsed = parseDetails(values, `${pet.id}.`, keys);
    if (!parsed.success) {
      setError("Revisá los datos del perfil antes de continuar.");
      return false;
    }
    const current = profileDetails(pet);
    if (keys.every(key => parsed.data[key] === undefined || parsed.data[key] === current[key])) return true;
    return change({ type: "details", id: pet.id, details: parsed.data }, "Datos del perfil guardados.");
  }
  async function handleQuote(days: QuoteRequest["days"]) {
    if (await change({ type: "plan", id: pet.id, days }, "")) navigate("result");
  }
  async function handleLogout() {
    if (pending) return;
    setPending(true);
    setNotice("Cerrando sesión…");
    const message = await submitAuth("sign-out");
    if (!message) { window.location.replace("/mi-dnature"); return; }
    setPending(false);
    setNotice("");
    setError(message);
  }

  const householdPlans = pets.flatMap(member => {
    if (!member.plan) return [];
    const current = quotePet(member);
    return current.success ? [{ ...member.plan, pet: current.data }] : [];
  });
  if (view !== "home" && pet) {
    const plans = pet.plan ? [pet.plan] : [];
    const answers = profileAnswers(pet);
    return <div className={feeding.page}>
      <button className={styles.link} type="button" onClick={handleReturn} disabled={pending}><ArrowLeft size={18} aria-hidden="true" /> Mi manada</button>
      {view === "result" && pet.plan ?
        <FeedingResults plans={plans} householdPlans={householdPlans} freshIds={[pet.id]} pets={[petIdentity(pet)]} answers={answers} headingRef={heading}
          onEdit={handleGuide} onEditAllergies={handleGuide} onShowPets={handleReturn} /> :
        <FeedingWorkflow pets={[petIdentity(pet)]} savedPlans={plans} account={{ initial: { ...answers, days: String(pet.plan?.days ?? 28) }, derivedAge: !!pet.birthday, save: handleProgress, quote: handleQuote }}
          onAddPet={pets.length < MAX_PETS ? handleAddAnother : undefined} onShowPets={handleReturn} fromDashboard={false} />}
      {notice && <p role="status">{notice}</p>}
      {error && <p className={feeding.notice} role="alert">{error}</p>}
    </div>;
  }

  return <div className={styles.page}>
    <header className={styles.welcome}>
      <div className={styles.container}>
        <div>
          <SectionEyebrow tone="light" label="Mi DNAture" />
          <h1 tabIndex={-1}>Hola, <span>{user.name.split(" ")[0]}.</span></h1>
        </div>
        <div className={styles.tools}>
          <button className={styles.link} type="button" onClick={handleCustomer} disabled={pending} aria-label="Mi perfil"><UserRound size={19} aria-hidden="true" /><span>Mi perfil</span></button>
          <Link className={styles.link} href="/favoritos" aria-label="Favoritos"><Heart size={19} aria-hidden="true" /><span>Favoritos</span></Link>
          <button className={styles.link} type="button" onClick={handleLogout} disabled={pending} aria-label="Cerrar sesión"><LogOut size={19} aria-hidden="true" /><span>Cerrar sesión</span></button>
        </div>
      </div>
    </header>
    <div className={styles.container}>
      <p role="status" className={styles.status}>{notice}</p>
      {!panel && error && <p role="alert">{error}</p>}
      {commerce&&<nav className={commerceStyles.nav} aria-label="Mis compras">
        <Link href="/mi-dnature/pedidos">Mis pedidos</Link><Link href="/mi-dnature/direcciones">Mis direcciones</Link>
        {staff&&<Link href="/operaciones">Gestionar pedidos</Link>}
      </nav>}
      <ImportPets onImport={handleImport} pending={pending} />
      {!pets.length ? <div className={styles.intro}>
        <div>
          <SectionEyebrow label="Tu manada" />
          <h2>¿Quién te acompaña?</h2>
          <p>Creá un perfil para cada perro o gato. Podés seguir su peso, anotar vacunas y preparar su plan de alimentación.</p>
          <Button type="button" onClick={handleNew} disabled={pending}>Agregar mascota <Plus size={20} aria-hidden="true" /></Button>
        </div>
        <Image src="/images/pets/pet-diversity-v2.svg" width={720} height={360} unoptimized alt="" />
      </div> : <>
        <div className={styles.switcher}>
          <div role="group" aria-label="Mis mascotas" className={styles.tabs}>
            {pets.map((item) => <button type="button" key={item.id} value={item.id} onClick={handleSelect} aria-pressed={pet.id === item.id}>{item.name}</button>)}
          </div>
          {pets.length < MAX_PETS && <Button compact className={styles.inline} type="button" onClick={handleNew} disabled={pending} aria-label="Agregar mascota"><Plus size={18} aria-hidden="true" /><span>Agregar mascota</span></Button>}
        </div>
        {commerce&&<div className={commerceStyles.nav}><Link href={"/mi-dnature/pedidos?pet="+encodeURIComponent(pet.id)}>Productos comprados para {pet.name}</Link></div>}
        <PetJournal key={pet.id} pet={pet} householdPlans={householdPlans} onProfile={handleProfile} onRemove={handleRemove} onRecord={handleRecord} onErase={handleErase} onPlan={handleGuide} />
      </>}
    </div>
    <Drawer open={!!panel} onClose={handleClose} eyebrow="Mi DNAture" title={panel ? titles[panel] : "Mi DNAture"}>
      {panel === "customer" && <CustomerForm customer={user} onSave={handleSavedCustomer} />}
      {(panel === "new" || panel === "profile") && <PetProfileEditor pet={panel === "new" ? undefined : petIdentity(pet)} hasPlan={panel === "profile" && !!pet?.plan}
        account={{ birthday: panel === "new" ? null : pet.birthday, details: panel === "new" ? {} : profileDetails(pet), pending, save: handleSavePet }} onCancel={handleClose} />}
      {panel === "record" && <JournalForm pet={pet} pending={pending} initial={entry} kind={kind} onSave={handleSaveEntry} />}
      {(panel === "erase" || panel === "remove") && <>
        <p>{panel === "erase" ? `Vas a borrar «${entry?.title}» de su historia.` : "Se eliminarán su perfil, su propuesta y todos sus registros."} Esta acción no se puede deshacer.</p>
        <div className={styles.actions}>
          <button type="button" onClick={handleClose} className={styles.link} disabled={pending}>Cancelar</button>
          <Button type="button" onClick={handleDelete} disabled={pending}><Trash2 size={18} aria-hidden="true" />{pending ? "Eliminando…" : "Sí, eliminar"}</Button>
        </div>
      </>}
      {panel && error && <p role="alert">{error}</p>}
    </Drawer>
  </div>;
}
