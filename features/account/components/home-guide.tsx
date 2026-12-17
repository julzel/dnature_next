import { SectionEyebrow } from "@/components/section-eyebrow";
import { ArrowCta } from "@/components/arrow-cta";
import { PetExperience } from "@/features/experience/components/pet-experience";
import { ExperienceChoiceImage } from "@/features/experience/components/experience-choice-image";
import { currentCustomer } from "../server/session";
import { SessionGuard } from "./session-guard";
import styles from "./account.module.css";

export async function HomeGuide() {
  const customer = await currentCustomer().catch(() => undefined);
  if (customer === undefined) return <p role="alert">No pudimos verificar tu sesión. <a href="/mi-dnature">Reintentar en Mi DNAture</a></p>;
  if (!customer) return <PetExperience />;
  return <div className={styles.intro}>
    <SessionGuard />
    <div>
      <SectionEyebrow label="Tu manada DNAture" />
      <h2>Hola, {customer.name}.</h2>
      <p>Elegí una mascota o agregá un perfil para empezar su guía de alimentación.</p>
      <ArrowCta href="/mi-dnature" label="Ver mis mascotas" />
    </div>
    <ExperienceChoiceImage experience="guided" />
  </div>;
}
