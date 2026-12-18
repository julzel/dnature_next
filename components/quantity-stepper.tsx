import type { ChangeEventHandler, Ref } from "react";
import { Minus, Plus } from "lucide-react";
import { Input } from "./input";
import formControl from "./form-control.module.css";
import styles from "./quantity-stepper.module.css";

type QuantityStepperProps = {
  id: string;
  label?: string;
  productName?: string;
  inputRef?: Ref<HTMLInputElement>;
  value: string;
  min?: number;
  max?: number;
  disabled: boolean;
  disableDecrease?: boolean;
  disableIncrease?: boolean;
  errorId?: string;
  onChange: ChangeEventHandler<HTMLInputElement>;
  onStep: (value: string) => void;
};

export function QuantityStepper({
  id, label, productName, inputRef, value, min = 1, max,
  disabled, disableDecrease, disableIncrease, errorId, onChange, onStep,
}: QuantityStepperProps) {
  const quantity = Number(value);
  const description = productName ? `cantidad de ${productName}` : "cantidad";

  function handleDecrease() {
    onStep(String(Number.isSafeInteger(quantity) ? Math.max(min, quantity - 1) : min));
  }

  function handleIncrease() {
    const next = Number.isSafeInteger(quantity) && quantity >= min ? quantity + 1 : min;
    onStep(String(Math.min(max ?? Number.MAX_SAFE_INTEGER, next)));
  }

  return (
    <div className={`${styles.stepper} ${formControl.focusable}`}>
      {label && <label className="sr-only" htmlFor={id}>{label}</label>}
      <button
        type="button"
        onClick={handleDecrease}
        disabled={disabled || disableDecrease || quantity <= min}
        aria-label={`Disminuir ${description}`}
      >
        <Minus size={16} aria-hidden="true" />
      </button>
      <Input
        embedded
        ref={inputRef}
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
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
        disabled={disabled || disableIncrease || (max !== undefined && quantity >= max)}
        aria-label={`Aumentar ${description}`}
      >
        <Plus size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
