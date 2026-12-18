import styles from "@/features/orders/components/commerce.module.css";

export function PurchaseProgress({ step }: { step: "details" | "review" | "confirmation" }) {
  return (
    <ol className={styles.steps} aria-label="Progreso del pedido">
      <li aria-current={step === "details" ? "step" : undefined}>01 · Entrega</li>
      <li aria-current={step === "review" ? "step" : undefined}>02 · Revisión y pago</li>
      <li aria-current={step === "confirmation" ? "step" : undefined}>03 · Confirmación</li>
    </ol>
  );
}
