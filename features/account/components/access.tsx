"use client";

import { useSearchParams } from "next/navigation";
import { Button } from "@/components/button";
import { Input } from "@/components/input";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { SectionEyebrow } from "@/components/section-eyebrow";
import { submitAuth } from "../auth-client";
import styles from "./account.module.css";

export function Access() {
  const favorites = useSearchParams().get("favoritos");
  const [register, setRegister] = useState(favorites !== "ingreso");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  function handleMode() { setRegister(!register); setShow(false); setError(""); }
  function handleVisibility() { setShow(!show); }
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    if (register && !name) { setError("Ingresá tu nombre."); return; }
    const credentials = { email: String(data.get("email")).trim(), password: String(data.get("password")) };
    setPending(true);
    setError("");
    const message = register ? await submitAuth("sign-up/email", { ...credentials, name }) : await submitAuth("sign-in/email", credentials);
    if (!message) { window.location.replace(favorites ? "/favoritos" : "/mi-dnature"); return; }
    setError(message);
    setPending(false);
  }

  const label = register ? "Crear cuenta" : "Iniciar sesión";
  const Icon = show ? EyeOff : Eye;
  return <div className={styles.access}>
    <div className={styles.cover}>
      <div>
        <SectionEyebrow label="Mi DNAture" tone="light" />
        <h1>La historia de <span>tu manada.</span></h1>
        <p>Desde su primer día en casa hasta su próxima vacuna. Guardá sus avances y descubrí qué alimentos le han sentado bien.</p>
      </div>
      <Image src="/images/pets/dog-caring-for-cat-v2.svg" alt="" width={600} height={400} loading="eager" unoptimized />
    </div>
    <div className={styles.accessBody}>
      <div>
        <h2>{register ? "Creá tu cuenta" : "¡Qué bueno verte!"}</h2>
        <p>{register ? "¿Ya tenés cuenta?" : "¿Primera visita?"} <button type="button" onClick={handleMode} disabled={pending} className={styles.link}>{register ? "Iniciar sesión" : "Crear cuenta"}</button></p>
        <form onSubmit={handleSubmit} className={styles.form} aria-busy={pending}>
          {register && <label>Tu nombre<Input name="name" autoComplete="name" maxLength={80} required /></label>}
          <label>Correo electrónico<Input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
          <div className={styles.password}>
            <label>Contraseña<Input name="password" type={show ? "text" : "password"} autoComplete={register ? "new-password" : "current-password"} required minLength={register ? 10 : undefined} maxLength={128} aria-describedby={register ? "length" : undefined} /></label>
            <button type="button" className="icon-button" onClick={handleVisibility} aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}><Icon size={20} aria-hidden="true" /></button>
          </div>
          {register && <small id="length">Usá al menos 10 caracteres.</small>}
          {error && <p role="alert">{error}</p>}
          <Button type="submit" disabled={pending}>
            {pending ? "Un momento…" : label}<ArrowRight size={20} aria-hidden="true" />
          </Button>
          <span role="status" className="sr-only">{pending ? "Procesando tu solicitud…" : ""}</span>
        </form>
        <Link className={styles.browse} href="/productos" prefetch={false}>Seguir explorando sin cuenta <ArrowUpRight size={18} aria-hidden="true" /></Link>
      </div>
    </div>
  </div>;
}
