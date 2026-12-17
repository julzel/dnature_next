import "server-only";
import { randomUUID } from "node:crypto";
import { MAX_PETS } from "@/features/experience/data/pet-profiles";
import { plansFromQuote } from "@/features/feeding/lib/saved-feeding-plans";
import { createFeedingQuote } from "@/features/feeding/server/quote";
import type { QuoteRequest } from "@/features/feeding/lib/intake";
import { petIdentity, type Command, type Pet } from "../model";

export const conflict = "Los datos cambiaron. Recargá la página antes de volver a guardar.";

async function setPlans(pets: Pet[], request: QuoteRequest) {
  for (const input of request.pets) {
    const pet = pets.find((item) => item.id === input.id);
    if (!pet || pet.name !== input.name || pet.breed !== input.breed || pet.species !== input.species) return conflict;
  }
  try {
    // Only the server can write quantities, prices or guidance to a customer account.
    const plans = plansFromQuote(await createFeedingQuote(request), request.pets);
    for (const plan of plans) pets.find((pet) => pet.id === plan.pet.id)!.plan = plan;
  } catch {
    return "No pudimos actualizar los paquetes. Conservamos tus respuestas. Intentá de nuevo o guardá solo los perfiles.";
  }
}

export async function applyChange(pets: Pet[], command: Command): Promise<string | undefined> {
  const limit = `Podés guardar hasta ${MAX_PETS} mascotas.`;
  if (command.type === "import") {
    if (pets.length + command.profiles.length > MAX_PETS) return limit;
    const imported = command.profiles.map((profile) => ({
      ...profile, id: randomUUID(), entries: [], plan: null, birthday: null,
    }));
    const ids = new Map(command.profiles.map(({ id }, index) => [id, imported[index].id]));
    if (ids.size !== imported.length) return conflict;
    for (const request of command.requests) {
      const error = await setPlans(imported, { days: request.days, pets: request.pets.map((pet) => ({ ...pet, id: ids.get(pet.id) ?? "" })) });
      if (error) return error;
    }
    pets.push(...imported);
    return;
  }
  if (command.type === "plan") return setPlans(pets, command.request);
  if (command.type === "profile" && !command.id) {
    if (pets.length >= MAX_PETS) return limit;
    pets.push({ ...command.profile, id: randomUUID(), entries: [], plan: null });
    return;
  }
  const index = pets.findIndex((pet) => pet.id === command.id);
  const pet = pets[index];
  if (!pet) return conflict;
  switch (command.type) {
    case "remove":
      pets.splice(index, 1);
      break;
    case "profile":
      if (command.profile.birthday && pet.entries.some((entry) => entry.date < command.profile.birthday!)) return "Hay registros anteriores a esa fecha de nacimiento.";
      if (command.profile.species !== pet.species || command.profile.breed !== pet.breed || command.profile.birthday !== pet.birthday) pet.plan = null;
      Object.assign(pet, command.profile);
      if (pet.plan) {
        Object.assign(pet.plan.pet, petIdentity(pet));
        pet.plan.result.name = pet.name;
      }
      break;
    case "record":
      if (pet.birthday && command.entry.date < pet.birthday) return "La fecha del registro es anterior al nacimiento.";
      pet.entries = [command.entry, ...pet.entries.filter((item) => item.id !== command.entry.id)].sort((a, b) => b.date.localeCompare(a.date));
      if (pet.entries.length > 1000) return "Llegaste a 1000 registros. Eliminá uno antes de agregar otro.";
      break;
    case "erase":
      pet.entries = pet.entries.filter((item) => item.id !== command.entryId);
      break;
  }
}
