import "server-only";
import { randomUUID } from "node:crypto";
import { MAX_PETS } from "@/features/experience/data/pet-profiles";
import { plansFromQuote, reusablePlan } from "@/features/feeding/lib/saved-feeding-plans";
import { createFeedingQuote } from "@/features/feeding/server/quote";
import { feedingPetSchema, petDetailsSchema, type PetDetails, type QuoteRequest } from "@/features/feeding/lib/intake";
import { petIdentity, profileDetails, today, type Command, type Pet } from "../model";

export const conflict = "Los datos cambiaron. Recargá la página antes de volver a guardar.";

const journalLimit = "Llegaste a 1000 registros. Eliminá uno antes de agregar otro.";

function saveDetails(pet: Pet, input: PetDetails) {
  const { weight, ...details } = input;
  if (weight !== undefined && profileDetails(pet).weight !== weight) {
    if (pet.entries.length >= 1000) return journalLimit;
    pet.entries.unshift({ id: randomUUID(), date: today(), kind: "weight", title: String(weight), notes: "", due: null, path: null });
  }
  if (pet.birthday) delete details.age;
  pet.details = details;
}

function quotePet(pet: Pet) {
  const identity = petIdentity(pet);
  return feedingPetSchema.safeParse(pet.species === "dog" ? { ...identity, ...profileDetails(pet) } : identity);
}

function refreshPlan(pet: Pet) {
  if (!pet.plan) return;
  const parsed = quotePet(pet);
  pet.plan = parsed.success ? reusablePlan(parsed.data, [pet.plan]) ?? null : null;
}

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
    const imported = command.profiles.map(({ details, ...profile }) => {
      const pet: Pet = { ...profile, id: randomUUID(), entries: [], plan: null, birthday: null, details: {} };
      if (details) saveDetails(pet, details);
      return pet;
    });
    const ids = new Map(command.profiles.map(({ id }, index) => [id, imported[index].id]));
    if (ids.size !== imported.length) return conflict;
    for (const request of command.requests) {
      const inputs: QuoteRequest["pets"] = [];
      for (const item of request.pets) {
        const pet = imported.find(profile => profile.id === ids.get(item.id));
        if (!pet || pet.name !== item.name || pet.breed !== item.breed || pet.species !== item.species) return conflict;
        if (item.species === "dog") {
          const saved = petDetailsSchema.strip().parse(item);
          saveDetails(pet, { ...saved, ...profileDetails(pet) });
        }
        const parsed = quotePet(pet);
        if (!parsed.success) return conflict;
        inputs.push(parsed.data);
      }
      const error = await setPlans(imported, { days: request.days, pets: inputs });
      if (error) return error;
    }
    pets.push(...imported);
    return;
  }
  if (command.type === "profile" && !command.id) {
    if (pets.length >= MAX_PETS) return limit;
    const { details, ...identity } = command.profile;
    const pet: Pet = { ...identity, id: randomUUID(), entries: [], plan: null, details: {} };
    if (details) saveDetails(pet, details);
    pets.push(pet);
    return;
  }
  const index = pets.findIndex((pet) => pet.id === command.id);
  const pet = pets[index];
  if (!pet) return conflict;
  switch (command.type) {
    case "plan": {
      const parsed = quotePet(pet);
      if (!parsed.success) return "Revisá los datos del perfil antes de calcular la porción.";
      return setPlans(pets, { days: command.days, pets: [parsed.data] });
    }
    case "details": {
      const error = saveDetails(pet, { ...pet.details, ...command.details });
      if (error) return error;
      break;
    }
    case "remove":
      pets.splice(index, 1);
      return;
    case "profile": {
      if (command.profile.birthday && pet.entries.some((entry) => entry.date < command.profile.birthday!)) return "Hay registros anteriores a esa fecha de nacimiento.";
      if (command.profile.species !== pet.species || command.profile.breed !== pet.breed || command.profile.birthday !== pet.birthday) pet.plan = null;
      const { details, ...identity } = command.profile;
      const sameSpecies = pet.species === identity.species;
      Object.assign(pet, identity);
      const error = saveDetails(pet, details ?? (sameSpecies ? pet.details : {}));
      if (error) return error;
      break;
    }
    case "record":
      if (pet.birthday && command.entry.date < pet.birthday) return "La fecha del registro es anterior al nacimiento.";
      pet.entries = [command.entry, ...pet.entries.filter((item) => item.id !== command.entry.id)].sort((a, b) => b.date.localeCompare(a.date));
      if (pet.entries.length > 1000) return journalLimit;
      break;
    case "erase":
      pet.entries = pet.entries.filter((item) => item.id !== command.entryId);
      break;
  }
  refreshPlan(pet);
}
