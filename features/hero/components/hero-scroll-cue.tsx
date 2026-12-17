import { ArrowDown, ArrowUpRight, PawPrint } from "lucide-react";
import styles from "./hero-scroll-cue.module.css";

export function HeroScrollCue() {
  return (
    <div className={styles.foot}>
      <a href="/mi-dnature"><PawPrint aria-hidden="true" /> Mi DNAture <span>Perfiles, vacunas y seguimiento</span><ArrowUpRight aria-hidden="true" /></a>
      <a className={styles.cue} href="#experiencia-personalizada" aria-label="Desplazarse a Cuéntanos sobre tu mascota">
        <ArrowDown aria-hidden="true" />
      </a>
    </div>
  );
}
