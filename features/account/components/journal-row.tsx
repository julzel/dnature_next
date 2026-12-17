import Link from "next/link";
import { ArrowUpRight, Flag, NotebookPen, Pencil, Scale, ShoppingBag, Syringe, Trash2 } from "lucide-react";
import { entryTypes, formatDay, type JournalEntry } from "../model";
import styles from "./account.module.css";

const icons = { weight: Scale, medical: NotebookPen, milestone: Flag, product: ShoppingBag, vaccine: Syringe };

type Props = { entry: JournalEntry; onEdit: (entry: JournalEntry) => void; onDelete: (entry: JournalEntry) => void };

export function JournalRow({ entry, onEdit, onDelete }: Props) {
  const Icon = icons[entry.kind];
  function handleEdit() { onEdit(entry); }
  function handleDelete() { onDelete(entry); }
  return <li className={styles.row}>
    <Icon size={22} strokeWidth={1.6} aria-hidden="true" />
    <div>
      <p className={styles.meta}>{entryTypes[entry.kind]} · <time dateTime={entry.date}>{formatDay(entry.date)}</time></p>
      <h3>{entry.title}{entry.kind === "weight" && " kg"}</h3>
      {entry.notes && <p className={styles.notes}>{entry.notes}</p>}
      {entry.due && <p>Próximo control · <time dateTime={entry.due}>{formatDay(entry.due)}</time></p>}
      {entry.path && <Link className={styles.browse} href={entry.path} prefetch={false}>Ver producto <ArrowUpRight size={16} aria-hidden="true" /></Link>}
    </div>
    <div className={styles.tools}>
      <button type="button" className="icon-button" aria-label={`Editar registro de ${entry.title}`} onClick={handleEdit}><Pencil size={18} aria-hidden="true" /></button>
      <button type="button" className="icon-button" aria-label={`Eliminar registro de ${entry.title}`} onClick={handleDelete}><Trash2 size={18} aria-hidden="true" /></button>
    </div>
  </li>;
}
