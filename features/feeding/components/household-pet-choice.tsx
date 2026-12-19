import { Select } from "@/components/select";
import type { SavedFeedingPlan } from "../lib/saved-feeding-plans";

export function HouseholdPetChoice({ plan, value, disabled, onChange }: {
  plan: SavedFeedingPlan;
  value: string;
  disabled: boolean;
  onChange: (id: string, choice: string) => void;
}) {
  function handleChoice(choice: string) { onChange(plan.pet.id, choice); }
  return <Select label={plan.pet.name} value={value} disabled={disabled} onValueChange={handleChoice}
    options={[...plan.result.packages.map(pack => ({ value: pack.id, label: pack.name })),
      { value: "skip", label: "No incluir" }]} />;
}
