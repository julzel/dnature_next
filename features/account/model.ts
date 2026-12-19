import { z } from "zod";
import { MAX_PETS, type PetProfile } from "@/features/experience/data/pet-profiles";
import { feedingGroups, type FeedingAnswers, type FeedingKey } from "@/features/feeding/data/questions";
import { feedingPetSchema, petDetailsSchema, quoteRequestSchema, type PetDetails } from "@/features/feeding/lib/intake";
import { planSchema } from "@/features/feeding/lib/saved-feeding-plans";

const localDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Costa_Rica" });
export function today() { return localDate.format(new Date()); }
const dateLabel = new Intl.DateTimeFormat("es-CR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export function formatDay(day: string) { return dateLabel.format(new Date(day)); }
export function ageInMonths(birth: string, now = today()) {
  const [year, month, day] = birth.split("-").map(Number);
  const [y, m, d] = now.split("-").map(Number);
  return (y - year) * 12 + m - month - Number(d < day);
}
export function ageLabel(birth: string, now = today()) {
  const months = ageInMonths(birth, now);
  if (months < 1) return "Menos de un mes";
  const years = Math.floor(months / 12);
  return [years && (years === 1 ? "1 año" : years + " años"), months % 12 && (months % 12 === 1 ? "1 mes" : months % 12 + " meses")].filter(Boolean).join(" y ");
}

const past = z.iso.date().refine((date) => date <= today() && date >= "1900-01-01");
const name = z.string().trim().min(1).max(60);
const species = z.enum(["cat", "dog"]);
const breed = z.string().trim().min(1).max(80);
const identity = z.object({ name, species, breed, birthday: past.nullable() });
const storedDetails = petDetailsSchema.omit({ weight: true });
export const entryTypes = {
  weight: "Peso",
  milestone: "Hito",
  vaccine: "Vacuna",
  medical: "Consulta o tratamiento",
  product: "Producto",
} as const;
const entry = z.object({
  id: z.uuid(),
  kind: z.enum(["weight", "milestone", "vaccine", "medical", "product"]),
  date: past,
  title: z.string().trim().min(1).max(160),
  notes: z.string().trim().max(1200),
  due: z.iso.date().nullable(),
  path: z.string().max(500).regex(/^\/producto\/[^/?#\\]+$/).nullable(),
}).refine((item) => !item.due || (["vaccine", "medical"].includes(item.kind) && item.due > item.date))
  .refine((item) => !item.path || item.kind === "product")
  .refine((item) => item.kind !== "weight" || (/^\d{1,3}(\.\d{1,2})?$/.test(item.title) && Number(item.title) > 0 && Number(item.title) <= 200));
const pet = identity.extend({
  id: z.uuid(),
  entries: z.array(entry).max(1000),
  plan: planSchema.nullable(),
  details: storedDetails.optional(),
}).refine((record) => !record.birthday || record.entries.every((item) => item.date >= record.birthday!)).transform(record => {
  if (record.details) return { ...record, details: record.details };
  // Legacy households kept answers only in the proposal. Upgrade on read,
  // then persist with the next revision-checked household write.
  const { plan, entries } = record;
  if (!plan || plan.pet.species !== "dog") return { ...record, details: {} as z.infer<typeof storedDetails> };
  const details = storedDetails.strip().parse(plan.pet);
  if (record.birthday) delete details.age;
  const date = localDate.format(new Date(plan.calculatedAt));
  const latest = entries.find(item => item.kind === "weight");
  if ((!latest || latest.date < date) && Number(latest?.title) !== plan.pet.weight && entries.length < 1000) {
    entries.push({ id: record.id, kind: "weight", date, title: String(+plan.pet.weight.toFixed(2)), notes: "Peso del plan de alimentación", path: null, due: null });
    entries.sort((a, b) => b.date.localeCompare(a.date));
  }
  const weight = entries.find(item => item.kind === "weight");
  return { ...record, details, plan: weight && Number(weight.title) !== plan.pet.weight ? null : plan };
});
export const householdSchema = z.object({ pets: z.array(pet).max(MAX_PETS) });
export const commandSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("profile"), id: z.uuid().optional(), profile: identity.extend({ details: petDetailsSchema.optional() }) }),
  z.object({ type: z.literal("remove"), id: z.uuid() }),
  z.object({ type: z.literal("record"), id: z.uuid(), entry }),
  z.object({ type: z.literal("erase"), id: z.uuid(), entryId: z.uuid() }),
  z.object({ type: z.literal("details"), id: z.uuid(), details: petDetailsSchema }),
  z.object({ type: z.literal("plan"), id: z.uuid(), days: quoteRequestSchema.shape.days }).strict(),
  z.object({ type: z.literal("import"), profiles: z.array(z.object({ id: z.string().min(1).max(100), name, breed, species, details: petDetailsSchema.optional() })).min(1).max(MAX_PETS),
    requests: z.array(quoteRequestSchema).max(2) }),
]);

export type Customer = { id: string; name: string; email: string; phone: string; locality: string };
export type Pet = z.infer<typeof pet>;
export type JournalEntry = z.infer<typeof entry>;
export type Kind = JournalEntry["kind"];
export type Command = z.infer<typeof commandSchema>;
export type Household = z.infer<typeof householdSchema> & { revision: number };

export function petIdentity({ id, name, breed, species }: Pet): PetProfile {
  return { id, name, breed, species };
}


// Weight is recorded once, in the journal. A known birthday takes precedence
// over an approximate age entered in the questionnaire.
export function profileDetails(pet: Pet): PetDetails {
  const details: PetDetails = { ...pet.details };
  if (pet.birthday) details.age = +(ageInMonths(pet.birthday) / 12).toFixed(2);
  const weight = pet.entries.find(item => item.kind === "weight");
  if (weight) details.weight = Number(weight.title);
  return details;
}

export function quotePet(pet: Pet) {
  const identity = petIdentity(pet);
  return feedingPetSchema.safeParse(pet.species === "dog" ? { ...identity, ...profileDetails(pet) } : identity);
}

export function profileAnswers(pet: Pet): FeedingAnswers {
  return Object.fromEntries(Object.entries(profileDetails(pet)).map(([key, value]) =>
    [`${pet.id}.${key}`, String(value ?? "")]));
}

export function parseDetails(values: FeedingAnswers, prefix = "", keys: readonly FeedingKey[] = feedingGroups.flatMap(group => group.keys)) {
  const fields: Record<string, string | number | null> = {};
  for (const key of keys) {
    const value = values[prefix + key];
    if (value === undefined) continue;
    if (value === "") {
      if (key === "meals") fields.meals = null;
      continue;
    }
    fields[key] = key === "weight" || key === "age" || key === "meals" ? Number(value) : value;
  }
  return petDetailsSchema.safeParse(fields);
}
