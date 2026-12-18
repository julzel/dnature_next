import { randomUUID } from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { ageLabel, ageInMonths, commandSchema, householdSchema, profileAnswers, profileDetails, today, type Pet } from "../../model";
import { applyChange, conflict } from "../../server/change";

const profile = { name: "Sol", species: "cat", breed: "Mestizo", birthday: "2023-10-09" } as const;
const entry = { id: randomUUID(), kind: "vaccine", date: "2025-01-01", title: "Control", notes: "", due: "2026-01-01", path: null } as const;

test("journal rejects invalid dates, negative weights and unsafe product paths", () => {
  const record = (changes: object) => commandSchema.safeParse({ type: "record", id: randomUUID(), entry: { ...entry, ...changes } }).success;
  assert.equal(record({}), true);
  assert.equal(record({ date: "2050-01-01", due: null }), false);
  assert.equal(record({ due: "2024-02-01" }), false);
  assert.equal(record({ kind: "weight", title: "-1", due: null }), false);
  assert.equal(record({ kind: "product", path: "//example.com", due: null }), false);
  assert.equal(ageLabel("2023-10-09", "2025-10-08"), "1 año y 11 meses");
  assert.equal(ageLabel("2023-10-09", "2025-10-09"), "2 años");
});

test("unknown pets cannot be modified and updates stay with the selected pet", async () => {
  const pets: Pet[] = [];
  await applyChange(pets, { type: "profile", profile });
  await applyChange(pets, { type: "profile", profile });
  const id = pets[1].id;
  assert.equal(await applyChange(pets, { type: "record", entry, id: randomUUID() }), conflict);
  assert.equal(await applyChange(pets, { type: "record", entry, id }), undefined);
  await applyChange(pets, { type: "record", entry: { ...entry, title: "Vacuna" }, id });
  assert.equal(pets[0].entries.length, 0);
  assert.deepEqual(pets[1].entries.map((item) => item.title), ["Vacuna"]);
  await applyChange(pets, { type: "erase", id, entryId: entry.id });
  assert.equal(pets[1].entries.length, 0);
  await applyChange(pets, { type: "remove", id });
  assert.equal(pets.length, 1);
});

test("guest import remaps ids, verifies ownership and recreates referral from answers", async () => {
  const pets: Pet[] = [];
  const cat = { id: "pet-1", species: profile.species, breed: profile.breed, name: "Milo" };
  const request = { type: "import", profiles: [cat], requests: [{ days: 28, pets: [cat] }] };
  await applyChange(pets, commandSchema.parse(request));
  assert.notEqual(pets[0].id, cat.id);
  assert.equal(pets[0].plan?.result.id, pets[0].id);
  assert.match(pets[0].plan?.result.review ?? "", /gato/);
  await applyChange(pets, { type: "profile", profile: { ...profile, species: "dog" }, id: pets[0].id });
  assert.equal(pets[0].plan, null);
  assert.equal(commandSchema.safeParse({ type: "plan", request: { days: 28, pets: [{ ...cat, price: 1 }] } }).success, false);
});

const dog = { name: "Sol", breed: "Beagle", species: "dog", birthday: null } as const;
const details = {
  age: 7, weight: 12.5, lifeStage: "adult", neutered: "yes", body: "ideal",
  activity: "calm", behavior: "training", brachycephaly: "no",
  health: "condition", allergyStatus: "no", goal: "wellness", meals: 2,
} as const;

test("profile, guide and journal share one set of facts independently of quotes", async () => {
  const pets: Pet[] = [];
  await applyChange(pets, { type: "profile", profile: { ...dog, details: { age: 7, weight: 12.5 } } });
  const [pet] = pets;
  const id = pet.id;
  assert.equal(pets[0].plan, null);
  assert.equal(profileAnswers(pet)[`${id}.weight`], "12.5");
  assert.equal(profileAnswers(pet)[`${id}.health`], undefined);
  assert.ok(await applyChange(pets, { type: "plan", id, days: 14 }));
  await applyChange(pets, { type: "details", id, details });
  assert.equal(pet.entries.length, 1);
  assert.deepEqual(profileDetails(pet), details);
  assert.equal(await applyChange(pets, { type: "plan", id, days: 14 }), undefined);
  assert.match(pet.plan?.result.review ?? "", /salud/);
  await applyChange(pets, { type: "details", id, details: { meals: 3 } });
  assert.equal(pet.plan?.result.meals, 3);
  await applyChange(pets, { type: "record", id, entry: { ...entry, kind: "weight", title: "11", due: null, date: today() } });
  assert.equal(pet.plan, null);
  assert.equal(profileDetails(pet).weight, 11);
  assert.equal(pet.details.health, "condition");
  await applyChange(pets, { type: "erase", id, entryId: entry.id });
  assert.equal(profileDetails(pet).weight, 12.5);
  await applyChange(pets, { type: "profile", id, profile: { ...dog, breed: "Mestizo", birthday: "2023-01-01" } });
  assert.equal(pet.details.age, undefined);
  assert.equal(profileDetails(pet).age, +(ageInMonths("2023-01-01") / 12).toFixed(2));
  assert.equal(pet.details.activity, "calm");
});

test("older plan-only households upgrade once, retaining newer journal weights", async () => {
  const pets: Pet[] = [];
  await applyChange(pets, { type: "profile", profile: { ...dog, details } });
  const [pet] = pets;
  await applyChange(pets, { type: "plan", id: pet.id, days: 28 });
  const legacy = { ...pet, entries: [], details: undefined };
  const upgraded = householdSchema.parse({ pets: [legacy] });
  assert.deepEqual(profileDetails(upgraded.pets[0]), details);
  assert.equal(upgraded.pets[0].entries.length, 1);
  assert.deepEqual(householdSchema.parse(upgraded), upgraded);
  const newer = householdSchema.parse({ pets: [{ ...legacy, entries: [{ ...pet.entries[0], title: "13" }] }] });
  assert.equal(profileDetails(newer.pets[0]).weight, 13);
  assert.equal(newer.pets[0].plan, null);
  assert.equal(newer.pets[0].details.health, "condition");
});

test("partial guest answers transfer without a quote and invalid details are rejected", async () => {
  const pets: Pet[] = [];
  const item = { ...dog, id: "pet-1", details: { weight: 6.2, health: "unsure", age: 0 } };
  const command = { type: "import", profiles: [item, { ...dog, id: "pet-2" }], requests: [] };
  await applyChange(pets, commandSchema.parse(command));
  assert.deepEqual(profileDetails(pets[0]), item.details);
  assert.deepEqual(profileDetails(pets[1]), {});
  assert.equal(pets[0].plan, null);
  for (const invalid of [{ weight: -1 }, { age: 32 }, { meals: 8 }, { health: "maybe" }, { price: 0 }]) {
    assert.equal(commandSchema.safeParse({ type: "details", id: pets[0].id, details: invalid }).success, false);
  }
});
