import assert from "node:assert/strict";
import { test } from "node:test";
import guide from "../../data/customer-guide.json";
import faq from "../../data/faq.json";
import { findGuideAnswer, guideTopics } from "../../lib/customer-guide";

const tasks = guideTopics.flatMap((topic) => topic.tasks);
const entries = tasks.flatMap((task) => [task, ...(task.details ?? [])]);
const ids = entries.map((entry) => entry.answer_id);
const duplicates = new Map(Object.entries(guide.duplicate_of));

test("each FAQ has one home or an identical answer with the same sources and links", () => {
  assert.equal(guide.locale, faq.locale);
  assert.equal(new Set(guide.topics.map((topic) => topic.id)).size, guide.topics.length);
  assert.deepEqual([...ids, ...duplicates.keys()].sort(), faq.questions.map((q) => q.id).sort());
  for (const [from, to] of duplicates) {
    assert.ok(ids.includes(to), to);
    const original = faq.questions.find((q) => q.id === from);
    const target = faq.questions.find((q) => q.id === to);
    assert.ok(original && target);
    for (const key of ["answer_blocks", "sources", "links"] as const) {
      assert.deepEqual(original[key], target[key], from);
    }
  }
});

test("paths and related answers link directly to existing entries without repeating them", () => {
  for (const path of guide.paths) {
    assert.ok(path.answers.length > 0);
    assert.equal(new Set(path.answers).size, path.answers.length, path.label);
    for (const id of path.answers) assert.ok(ids.includes(id), id);
  }
  for (const task of tasks) {
    const seen = new Set([task.answer_id, ...(task.details ?? []).map((entry) => entry.answer_id)]);
    for (const id of task.related ?? []) {
      assert.ok(ids.includes(id) && !seen.has(id), id);
      seen.add(id);
    }
  }
});

test("every original title, customer label and alternate phrase has an unambiguous destination", () => {
  for (const q of faq.questions) {
    assert.equal(findGuideAnswer(q.question)?.id, duplicates.get(q.id) ?? q.id, q.question);
  }
  for (const entry of entries) {
    for (const phrase of [entry.label, ...(entry.aliases ?? [])]) {
      assert.equal(findGuideAnswer(phrase)?.id, entry.answer_id, phrase);
    }
  }
});

test("direct questions distinguish amounts, storage states and two different kinds of refusal", () => {
  const examples = [
    [" ¿CUANTO   le doy? ", "saber-cuanto-necesita"],
    ["¿Cómo divido la porción?", "cantidad-diaria"],
    ["cuántas veces al día", "frecuencia-perros-gatos"],
    ["COMO PAGO", "metodos-de-pago"],
    ["llegan a mi zona", "zonas-entrega"],
    ["cuanto dura congelada", "tiempo-descongelada"],
    ["cuánto dura descongelada", "duracion-refrigeracion"],
    ["mi gato rechaza la comida nueva", "gato-no-quiere-comer"],
    ["mi gato no quiere comer la comida nueva", "gato-no-quiere-comer"],
    ["mi gato dejó de comer", "ayuno-en-gatos"],
  ];
  for (const [query, expected] of examples) {
    assert.equal(findGuideAnswer(query)?.id, expected, query);
  }
  for (const query of ["", "¿?", "cuántos paquetes compro", "mi pedido llegó descongelado"]) {
    assert.equal(findGuideAnswer(query), undefined, query);
  }
});
