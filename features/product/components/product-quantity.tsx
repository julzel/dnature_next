"use client";

import { QuantityStepper } from "@/components/quantity-stepper";
import type { ChangeEvent } from "react";
import { quantityError } from "../lib/product-quantity";
import styles from "./product-detail.module.css";

export function ProductQuantity({ value, maximum, disabled, onChange }: { value: string; maximum?: number; disabled: boolean; onChange: (value: string) => void }) {
  const error = disabled ? null : quantityError(value, maximum);
  function handleChange(event: ChangeEvent<HTMLInputElement>) { onChange(event.currentTarget.value); }

  return <div className={styles.quantityField}>
    <label htmlFor="product-quantity">Cantidad</label>
    <QuantityStepper
      id="product-quantity"
      value={value}
      max={maximum}
      disabled={disabled}
      errorId={error ? "product-quantity-error" : undefined}
      onChange={handleChange}
      onStep={onChange}
    />
    {error && <p id="product-quantity-error" className={styles.fieldError} role="alert">{error}</p>}
  </div>;
}
