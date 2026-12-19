import { useState, type FormEvent } from "react";
import { Calculator } from "lucide-react";
import { Button } from "@/components/button";
import { Select } from "@/components/select";
import { householdQuoteSchema, reviewReason, type HouseholdRequest } from "../lib/intake";
import type { HouseholdQuote } from "../lib/result";
import type { SavedFeedingPlan } from "../lib/saved-feeding-plans";
import { HouseholdPetChoice } from "./household-pet-choice";
import { HouseholdSummary } from "./household-summary";
import styles from "./household.module.css";

export function HouseholdPlanner({ plans }: { plans: SavedFeedingPlan[] }) {
  const eligible = plans.filter(plan => !reviewReason(plan.pet) && !plan.result.review);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [days, setDays] = useState(String(eligible[0]?.days ?? 28));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [quote, setQuote] = useState<{ result: HouseholdQuote; request: HouseholdRequest }>();
  if (eligible.length < 2) return null;

  const selections = eligible.map(({ pet }) => ({ pet, choice: Object.hasOwn(choices, pet.id) ? choices[pet.id] : "base" }));
  const included = selections.filter(({ choice }) => choice !== "skip");
  function reset() { setQuote(undefined); setError(""); }
  function handleChoice(id: string, choice: string) { reset(); setChoices({ ...choices, [id]: choice }); }
  function handleDays(value: string) { reset(); setDays(value); }
  async function handleQuote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || included.length < 2) return;
    setPending(true);
    reset();
    try {
      const request = householdQuoteSchema.parse({ days: Number(days), selections: included });
      const response = await fetch("/api/feeding/quote", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });
      const result = await response.json();
      if (!response.ok) setError(result.message || "Revisá los perfiles y volvé a calcular.");
      else if (!result.ready) {
        const reasons = [...new Set<string>(result.issues)].join(" ");
        setError((reasons || "No pudimos completar esta combinación.") + " Revisá las opciones disponibles para cada mascota o consultanos.");
      }
      else setQuote({result,request});
    } catch {
      setError("No pudimos consultar la compra familiar. Intentá de nuevo.");
    } finally { setPending(false); }
  }
  return <section className={styles.planner} aria-label="Compra familiar">
    <h2>Una compra para tu manada</h2>
    <p>Elegí un paquete por mascota. Calculamos los envases que pueden compartir sin cambiar sus porciones y aplicamos el descuento que corresponda.</p>
    {eligible.length < plans.length && <p>Las mascotas que necesitan revisión individual quedan fuera de esta compra.</p>}
    <form onSubmit={handleQuote}>
      <div className={styles.fields}>
        {eligible.map((plan, index) => <HouseholdPetChoice key={plan.pet.id} plan={plan}
          value={selections[index].choice} disabled={pending} onChange={handleChoice} />)}
        <Select label="Duración de la compra" value={days} disabled={pending} onValueChange={handleDays}
          options={[{ value: "14", label: "14 días" }, { value: "28", label: "28 días" }]} />
      </div>
      {included.length < 2 && <p role="status">Incluí al menos dos mascotas para calcular la compra familiar.</p>}
      <Button variant="outline" type="submit" disabled={pending || included.length < 2}>
        <Calculator size={18} aria-hidden="true" />{pending ? "Calculando…" : "Calcular compra familiar"}
      </Button>
    </form>
    {error && <p role="alert">{error}</p>}
    {quote && <HouseholdSummary key={quote.result.calculatedAt} quote={quote.result} request={quote.request} />}
  </section>;
}
