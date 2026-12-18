import { Button } from "@/components/button";
import { Input } from "@/components/input";
import { TextArea } from "@/components/text-area";
import { NativeSelect } from "@/components/native-select";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { Check, Search } from "lucide-react";
import { useCart } from "@/features/cart/lib/cart-store";
import { entryTypes, today, type JournalEntry, type Kind, type Pet } from "../model";
import { getProductChoices } from "../server/actions";
import styles from "./account.module.css";

type Props = { pet: Pet; initial?: JournalEntry; kind: Kind; pending: boolean; onSave: (entry: JournalEntry) => void };
const labels = { product: "Nombre del producto", vaccine: "Nombre de la vacuna", medical: "Motivo o tratamiento", weight: "Peso en kg", milestone: "¿Qué pasó?" };

export function JournalForm({ pet, initial, kind, pending, onSave }: Props) {
  const [type, setType] = useState(kind);
  const [product, setProduct] = useState(initial?.kind === "product" ? initial.title : "");
  const [catalog, setCatalog] = useState<{ name: string; path: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const cart = useCart();
  const products = new Map<string, string>();
  for (const pack of pet.plan?.result.packages ?? []) for (const line of pack.lines) products.set(line.name, line.href);
  for (const item of cart.items) products.set(item.name, item.path);
  if (initial?.path) products.set(initial.title, initial.path);
  for (const item of catalog) products.set(item.name, item.path);
  const health = type === "medical" || type === "vaccine";
  function handleType(event: ChangeEvent<HTMLSelectElement>) { setType(event.target.value as Kind); }
  function handleProduct(event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) { setProduct(event.target.value); }
  async function handleCatalog() {
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      const choices = await getProductChoices();
      if (!choices?.length) setError("No hay productos disponibles. Podés escribir el nombre o volver a intentar.");
      else setCatalog(choices);
    } catch {
      setError("No pudimos cargar el catálogo. Podés escribir el nombre o volver a intentar.");
    } finally { setLoading(false); }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title")).trim();
    onSave({
      kind: type, id: initial?.id ?? crypto.randomUUID(), title,
      date: String(form.get("date")), notes: String(form.get("notes")).trim(),
      due: health && form.get("due") ? String(form.get("due")) : null,
      path: type === "product" ? products.get(title) ?? null : null,
    });
  }

  return <form className={styles.form} onSubmit={handleSubmit} aria-busy={pending}>
    <label>Tipo de registro
      <NativeSelect value={type} onChange={handleType}>{Object.entries(entryTypes).map(([key, name]) => <option value={key} key={key}>{name}</option>)}</NativeSelect>
    </label>
    <label>{labels[type]}
      {type === "product" ? <Input name="title" required maxLength={160} list="pet-products" value={product} onChange={handleProduct} /> :
        <Input key={type} name="title" required maxLength={160} defaultValue={initial?.kind === type ? initial.title : ""}
          {...(type === "weight" ? { type: "number", min: 0.01, max: 200, step: .01, inputMode: "decimal" as const } : {})} />}
    </label>
    {type === "product" && <>
      <datalist id="pet-products">{Array.from(products.keys()).map((name) => <option key={name} value={name} />)}</datalist>
      <small>Registrá solo lo que ya le diste. Podés escribir el nombre o elegir un producto.</small>
      {catalog.length ? <label>Productos DNAture
        <NativeSelect onChange={handleProduct} value={catalog.some((item) => item.name === product) ? product : ""}>
          <option value="" disabled>Elegí del catálogo</option>
          {catalog.map(({ name, path }) => <option key={path} value={name}>{name}</option>)}
        </NativeSelect>
      </label> : <button type="button" className={styles.link} disabled={loading || pending} onClick={handleCatalog}>
        <Search aria-hidden="true" size={18} /> {loading ? "Cargando productos…" : "Buscar en el catálogo"}
      </button>}
      <span className="sr-only" role="status">{loading ? "Cargando productos…" : catalog.length ? "Catálogo disponible." : ""}</span>
      {error && <p role="alert">{error}</p>}
    </>}
    <label>Fecha<Input type="date" name="date" required min={pet.birthday ?? "1900-01-01"} max={today()} defaultValue={initial?.date ?? today()} /></label>
    {health && <label>Próximo control (opcional)<Input type="date" name="due" defaultValue={initial?.due ?? ""} /></label>}
    <label>Notas (opcional)<TextArea name="notes" rows={4} maxLength={1200} defaultValue={initial?.notes}
      placeholder={health ? "Clínica, profesional e indicaciones recibidas" : type === "product" ? "Cantidad, frecuencia y cómo le sentó" : "Detalles que querés recordar"} /></label>
    {health && <small>Este registro es personal. Anotá las fechas indicadas por su profesional veterinario.</small>}
    <Button type="submit" disabled={pending}><Check size={18} aria-hidden="true" />{pending ? "Guardando…" : "Guardar registro"}</Button>
  </form>;
}
