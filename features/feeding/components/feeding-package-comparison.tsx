import { useId, useState, type ChangeEvent } from "react";
import { formatCatalogPrice } from "@/features/catalog/lib/catalog-money";
import type { SavedFeedingPlan } from "../lib/saved-feeding-plans";
import { FeedingPackage } from "./feeding-package";
import styles from "./feeding-results.module.css";

export function FeedingPackageComparison({ plan, savedDate }: { plan: SavedFeedingPlan; savedDate?: string }) {
  const { result, days } = plan;
  const available = result.packages.filter((pack) => pack.ready).sort((a, b) => a.total - b.total);
  const [selected, setSelected] = useState(available[0]?.id ?? result.packages[0]?.id);
  const group = useId();

  function handleSelect(event: ChangeEvent<HTMLInputElement>) { setSelected(event.currentTarget.value); }

  return <>
    {available.length > 1 && available[0].total < available[1].total && <p className={styles.lowest}>
      <strong>{available[0].name}</strong> es el paquete completo de menor costo para {result.name} en esta propuesta.
    </p>}
    <fieldset className={styles.mobileComparison}>
      <legend>Compará sus opciones</legend>
      <div>{result.packages.map((pack) => <label key={pack.id} data-selected={selected === pack.id}>
        <input type="radio" name={group} value={pack.id} checked={selected === pack.id} onChange={handleSelect} />
        <span><strong>{pack.name}</strong><span>{pack.ready ? formatCatalogPrice(pack.total) : "Por completar"}</span></span>
      </label>)}</div>
      <p className="sr-only" role="status">Mostrando el paquete {result.packages.find((pack) => pack.id === selected)?.name} para {result.name}.</p>
    </fieldset>
    <div className={styles.packages}>{result.packages.map((pack) => <FeedingPackage key={plan.calculatedAt + pack.id} profile={plan.pet} pack={pack} days={days} pet={result} active={selected === pack.id} savedDate={savedDate} />)}</div>
  </>;
}
