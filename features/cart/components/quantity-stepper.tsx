import { Input } from "@/components/input";
import type { ChangeEventHandler } from "react";
import { Minus, Plus } from "lucide-react";
import styles from "./quantity-stepper.module.css";

type QuantityStepperProps = {
  id: string;
  productName: string;
  value: string;
  disabled: boolean;
  errorId?: string;
  onChange: ChangeEventHandler<HTMLInputElement>;
  onStep: (value: string) => void;
};

export function QuantityStepper({
  id, productName, value, disabled, errorId, onChange, onStep,
}: QuantityStepperProps) {
  const quantity = Number(value);

  function handleDecrease() {
    onStep(String(Math.max(1, quantity - 1)));
  }

  function handleIncrease() {
    onStep(String(quantity + 1));
  }

  return (
    <div className={styles.stepper}>
      <label className="sr-only" htmlFor={id}>Cantidad</label>
      <button
        type="button"
        onClick={handleDecrease}
        disabled={disabled || quantity <= 1}
        aria-label={`Disminuir cantidad de ${productName}`}
      >
        <Minus size={16} aria-hidden="true" />
      </button>
      <Input
        embedded
        id={id}
        type="number"
        inputMode="numeric"
        min="1"
        step="1"
        value={value}
        onChange={onChange}
        disabled={disabled}
        aria-invalid={Boolean(errorId)}
        aria-describedby={errorId}
      />
      <button
        type="button"
        onClick={handleIncrease}
        disabled={disabled || Boolean(errorId)}
        aria-label={`Aumentar cantidad de ${productName}`}
      >
        <Plus size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
