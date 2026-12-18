"use client";
import { Input } from "@/components/input";
import { useState, useTransition, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { processOrder } from "../server/staff";
import type { Order } from "../model";
import styles from "./commerce.module.css";

const labels = {
  lookup: "Consultar pago",
  refund: "Devolver pago",
  capture: "Capturar fondos",
  void: "Anular autorización",
  sync: "Sincronizar",
  link: "Confirmar conciliación",
  prepare: "Preparar",
  ship: "Despachar o habilitar retiro",
  deliver: "Marcar entregado",
};
export function StaffControls({ order, adjusting }: { order: Order; adjusting: boolean }) {
  const [pending, run] = useTransition();
  const [external, setExternal] = useState(order.avify_id ?? "");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const router = useRouter();
  const actions: (keyof typeof labels)[] = [];
  if (adjusting) actions.push("lookup");
  else if (order.payment === "authorized") actions.push("capture", "void");
  if (order.payment === "unknown" || order.payment === "completing") actions.push("lookup");
  if (order.payment === "paid" && !adjusting) {
    if (order.sync === "review") actions.push("link");
    if (order.sync === "queued") actions.push("sync");
    if (order.sync === "synced" && order.fulfillment !== "delivered")
      actions.push(
        order.fulfillment === "waiting" ? "prepare" : order.fulfillment === "preparing" ? "ship" : "deliver",
      );
    actions.push("refund");
  }
  function change(e: React.ChangeEvent<HTMLInputElement>) {
    setExternal(e.target.value);
  }
  function submit(e: MouseEvent<HTMLButtonElement>) {
    const action = e.currentTarget.value as keyof typeof labels;
    if (!window.confirm(labels[action] + " · " + order.reference + " · ₡" + order.totals.total + "?")) return;
    run(async function process() {
      setError("");
      setStatus("");
      try {
        const result = await processOrder({ id: order.id, action, external });
        if (result.error) setError(result.error);
        else {
          setStatus("Consulta actualizada. Revisá el estado del pedido.");
          router.refresh();
        }
      } catch {
        setError("Verificá el movimiento antes de repetir la acción.");
      }
    });
  }
  return (
    <div className={styles.small}>
      {actions.includes("capture") && order.mode === "live" && (
        <label className={styles.field}>
          Confirmá disponibilidad y total en Avify. Ingresá el número del pedido reservado antes de capturar.
          <Input value={external} onChange={change} maxLength={100} />
        </label>
      )}
      {actions.includes("link") && (
        <label className={styles.field}>
          Pedido en Avify · Confirmá manualmente el pago y el inventario antes de vincularlo.
          <Input value={external} onChange={change} maxLength={100} />
        </label>
      )}
      <div className={styles.actions}>
        {actions.map((action) => (
          <button className={styles.link} key={action} value={action} onClick={submit} disabled={pending}>
            {labels[action]}
          </button>
        ))}
      </div>
      <p role="status">{pending ? "Procesando…" : status}</p>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
