import { z } from "zod";
import { MAX_PETS, type PetProfile } from "@/features/experience/data/pet-profiles";
import { quoteRequestSchema } from "@/features/feeding/lib/intake";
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
}).refine((record) => !record.birthday || record.entries.every((item) => item.date >= record.birthday!));
export const householdSchema = z.object({ pets: z.array(pet).max(MAX_PETS) });
export const commandSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("profile"), id: z.uuid().optional(), profile: identity }),
  z.object({ type: z.literal("remove"), id: z.uuid() }),
  z.object({ type: z.literal("record"), id: z.uuid(), entry }),
  z.object({ type: z.literal("erase"), id: z.uuid(), entryId: z.uuid() }),
  z.object({ type: z.literal("plan"), request: quoteRequestSchema }),
  z.object({ type: z.literal("import"), profiles: z.array(z.object({ id: z.string().min(1).max(100), name, breed, species })).min(1).max(MAX_PETS),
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
