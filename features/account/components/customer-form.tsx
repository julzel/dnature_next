import { Button } from "@/components/button";
import { Input } from "@/components/input";
import { useState, type FormEvent } from "react";
import { Check } from "lucide-react";
import { validPhone } from "@/lib/phone";
import { submitAuth } from "../auth-client";
import type { Customer } from "../model";
import styles from "./account.module.css";

export function CustomerForm({ customer, onSave }: { customer: Customer; onSave: (customer: Customer) => void }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const profile = { name: String(data.get("name")).trim(), phone: String(data.get("phone")).trim(), locality: String(data.get("locality")).trim() };
    if (!profile.name) { setError("Ingresá tu nombre."); return; }
    if (profile.phone && !validPhone(profile.phone)) { setError("Ingresá un teléfono válido, con código de país si corresponde."); return; }
    setPending(true);
    const message = await submitAuth("update-user", profile);
    setError(message);
    setPending(false);
    if (!message) onSave({ ...customer, ...profile });
  }
  return <form className={styles.form} onSubmit={handleSubmit} aria-busy={pending}>
    <label>Tu nombre<Input required name="name" autoComplete="name" maxLength={80} defaultValue={customer.name} /></label>
    <label>Correo de acceso<Input readOnly type="email" autoComplete="email" value={customer.email} /></label>
    <label>Teléfono (opcional)<Input type="tel" name="phone" autoComplete="tel" maxLength={30} minLength={8} defaultValue={customer.phone} /></label>
    <label>Localidad (opcional)<Input name="locality" autoComplete="address-level2" maxLength={120} defaultValue={customer.locality} /></label>
    {error && <p role="alert">{error}</p>}
    <Button type="submit" disabled={pending}><Check size={18} aria-hidden="true" />{pending ? "Guardando…" : "Guardar mis datos"}</Button>
  </form>;
}
