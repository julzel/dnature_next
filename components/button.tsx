import Link from "next/link";
import type { ComponentPropsWithRef } from "react";
import styles from "./button.module.css";

type ButtonProps = (ComponentPropsWithRef<"button"> | ComponentPropsWithRef<typeof Link>) & {
  variant?: "solid" | "outline" | "ghost";
  compact?: boolean;
};

export function Button({ variant = "solid", compact, className, ...props }: ButtonProps) {
  const classes = [styles.button, styles[variant], compact && styles.compact, className]
    .filter(Boolean).join(" ");

  if ("href" in props) return <Link {...props} className={classes} />;
  return <button type="button" {...props} className={classes} />;
}
