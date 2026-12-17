import { randomUUID } from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { ageLabel, commandSchema, type Pet } from "../../model";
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
