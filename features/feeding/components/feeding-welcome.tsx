import type { Ref } from "react";
import Link from "next/link";
import { ArrowCta } from "@/components/arrow-cta";
import { PetGroupPortrait } from "@/features/experience/components/pet-group-portrait";
import type { PetProfile } from "@/features/experience/data/pet-profiles";
import styles from "./feeding.module.css";

export function FeedingWelcome({ pets, onStart, headingRef }: { pets: PetProfile[]; onStart: () => void; headingRef: Ref<HTMLHeadingElement> }) {
  return <section className={styles.welcome} aria-label="Bienvenida a tus mascotas">
    <div className={styles.welcomeCopy}>
      <p className={styles.kicker}>Una alimentación tan única como ellos</p>
      <h1 ref={headingRef} tabIndex={-1}>{pets.length === 1 ? <>Hola, <span>{pets[0].name}.</span></> : <>Su bienestar <span>empieza aquí.</span></>}</h1>
      <p>Ya tenemos {pets.length === 1 ? "su perfil" : "sus perfiles"}. Sigamos con su alimentación.</p>
      <p>{pets.some((pet) => pet.species === "dog") ? "En tres pasos por perro revisaremos su rutina para estimar su porción y comparar cuatro paquetes, si corresponde." : "Para gatos te ofrecemos atención individual. Revisá sus datos y te ayudamos con el siguiente paso."}</p>
      <ArrowCta label="Conozcámoslos mejor" onClick={onStart} className={styles.startCta} />
      <Link href="/#experiencia-personalizada" className={styles.quietLink}>Editar o agregar mascotas</Link>
    </div>
    <ul className={styles.welcomePets}>{pets.map((pet) => <li key={pet.id}>
      <PetGroupPortrait pet={pet} proportional={pets.length > 1} />
      <h2>{pet.name}</h2><p>{pet.breed}</p>
    </li>)}</ul>
  </section>;
}
