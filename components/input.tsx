import type { ComponentPropsWithRef } from "react";
import styles from "./form-control.module.css";

type InputProps = ComponentPropsWithRef<"input"> & {
  embedded?: boolean;
};

export function Input({ embedded, className, ...props }: InputProps) {
  const classes = embedded ? className : [styles.control, className].filter(Boolean).join(" ");
  return <input {...props} className={classes} />;
}
