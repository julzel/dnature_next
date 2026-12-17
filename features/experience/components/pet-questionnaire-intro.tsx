import styles from "./pet-questionnaire-intro.module.css";

export function PetQuestionnaireIntro() {
  return (
    <div className={styles.intro}>
      <h2>Cada mascota tiene <span>su propia esencia.</span></h2>
      <p>Con su edad, peso y rutina podés comparar cuatro paquetes para perros adultos.</p>
      <p>Para gatos y casos especiales, te ofrecemos una consulta individual.</p>
    </div>
  );
}
