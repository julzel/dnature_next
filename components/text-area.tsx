import type { ComponentPropsWithRef } from "react";
import styles from "./form-control.module.css";

export function TextArea({ className, ...props }: ComponentPropsWithRef<"textarea">) {
  return <textarea {...props} className={className ? `${styles.control} ${className}` : styles.control} />;
}
