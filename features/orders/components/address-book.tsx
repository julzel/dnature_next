"use client";
import { Button } from "@/components/button";
import { Input } from "@/components/input";
import { NativeSelect } from "@/components/native-select";
import { useState, useTransition, type FormEvent } from "react";
import type { Address } from "../model";
import { saveAddress } from "../server/actions";
import styles from "./commerce.module.css";

export function AddressBook({ owner, initial }: { owner: string; initial: Address[] }) {
  const [entries, setEntries] = useState(initial);
  const [selected, setSelected] = useState<Address>();
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [pending, run] = useTransition();
  function edit(e: React.MouseEvent<HTMLButtonElement>) {
    setSelected(entries.find((a) => a.id === e.currentTarget.value));
    setError("");
    setFeedback("");
    document.getElementById("address-label")?.focus();
  }
  function save(value: Address, remove = false) {
    setError("");
    setFeedback("");
    run(async function persist() {
      try {
        const result = await saveAddress(owner, value, remove);
        if (!result.data) {
          setError(result.error);
          return;
        }
        setEntries(result.data);
        setSelected(undefined);
        setFeedback(remove ? "Dirección eliminada." : "Dirección guardada.");
      } catch {
        setError("No pudimos guardar el cambio. Revisá la conexión.");
      }
    });
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    save({
      id: selected?.id ?? "",
      label: String(fields.label),
      zone: fields.zone === "gam" ? "gam" : "outside",
      province: String(fields.province),
      canton: String(fields.canton),
      district: String(fields.district),
      address: String(fields.address),
      preferred: !!fields.preferred,
    });
  }
  function remove(e: React.MouseEvent<HTMLButtonElement>) {
    const row = entries.find((a) => a.id === e.currentTarget.value);
    if (row && window.confirm("¿Eliminar la dirección " + row.label + "?")) save(row, true);
  }
  return (
    <div className={styles.grid}>
      <div className={styles.stack}>
        <h2>Entregas a domicilio</h2>
        {!entries.length && <p>Guardá una dirección para usarla en tu próximo pedido.</p>}
        {entries.map((a) => (
          <section className={styles.section} key={a.id}>
            <h3>
              {a.label}
              {a.preferred ? " · Principal" : ""}
            </h3>
            <p>
              {a.province}, {a.canton}, {a.district}
              <br />
              {a.address}
            </p>
            <div className={styles.actions}>
              <button className={styles.link} value={a.id} onClick={edit} disabled={pending}>
                Editar
              </button>
              <button className={styles.link} onClick={remove} value={a.id} disabled={pending}>
                Eliminar
              </button>
            </div>
          </section>
        ))}
      </div>
      <form className={styles.aside} key={selected?.id ?? entries.length} onSubmit={submit}>
        <h2>{selected ? "Editar dirección" : "Nueva dirección"}</h2>
        <label className={styles.field}>
          Nombre de la dirección
          <Input
            id="address-label"
            name="label"
            placeholder="Casa, oficina…"
            required
            maxLength={50}
            defaultValue={selected?.label}
          />
        </label>
        <label className={styles.field}>
          Zona
          <NativeSelect required name="zone" defaultValue={selected?.zone ?? ""}>
            <option value="">Elegí una zona</option>
            <option value="gam">Dentro de la GAM</option>
            <option value="outside">Fuera de la GAM</option>
          </NativeSelect>
        </label>
        {(["province", "canton", "district", "address"] as const).map((field, i) => (
          <label className={styles.field} key={field}>
            {["Provincia", "Cantón", "Distrito", "Dirección exacta y referencias"][i]}
            <Input
              name={field}
              required
              minLength={i === 3 ? 10 : 1}
              maxLength={i === 3 ? 500 : 100}
              defaultValue={selected?.[field]}
            />
          </label>
        ))}
        <label className={styles.option}>
          <input type="checkbox" name="preferred" defaultChecked={selected?.preferred ?? !entries.length} />
          Usar como principal
        </label>
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : "Guardar dirección"}
        </Button>
        {selected && (
          <button type="button" className={styles.link} disabled={pending} onClick={edit}>
            Cancelar
          </button>
        )}
        {error && <p role="alert">{error}</p>}
        <p role="status">{feedback}</p>
      </form>
    </div>
  );
}
