import type { ComponentPropsWithRef } from "react";
import styles from "./form-control.module.css";

export function NativeSelect({ className, ...props }: ComponentPropsWithRef<"select">) {
  return <select {...props} className={className ? `${styles.control} ${className}` : styles.control} />;
}
