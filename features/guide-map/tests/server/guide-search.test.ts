import { test } from "node:test";
import assert from "node:assert/strict";
import faq from "@/features/faq/data/faq.json";
import guide from "@/features/faq/data/customer-guide.json";
import { satellites } from "../../camera";
import { searchTopics } from "../../search";
import { entries, getItem, topics } from "../../topics";

test("all public questions and guide phrases open the intended answer at a valid camera point", () => {
  const duplicates = new Map(Object.entries(guide.duplicate_of));
  const cases = faq.questions.map((q) => [q.question, duplicates.get(q.id) ?? q.id]);
  for (const entry of entries) {
    for (const phrase of [entry.label, ...entry.aliases]) cases.push([phrase, entry.id]);
  }
  for (const [phrase, id] of cases) {
    const [first] = searchTopics(phrase);
    const [topicId, answerId] = first.id.split("/");
    const topic = topics.find((topic) => topic.id === topicId);
    const item = getItem(topic, answerId);
    assert.ok(topic && item, phrase);
    assert.equal(item.question.id, id, phrase);
    assert.ok(satellites(topic.children.length)[item.slot]);
  }
});

test("topic and journey labels open a map with one position per question", () => {
  assert.equal(new Set(topics.map((topic) => topic.id)).size, topics.length);
  for (const topic of topics) {
    assert.equal(searchTopics(topic.label)[0].id, topic.id, topic.label);
    assert.equal(satellites(topic.children.length).length, topic.children.length);
    for (const [index, child] of topic.children.entries()) {
      assert.equal(getItem(topic, child.id)?.slot, index);
      assert.ok(child.name && child.question);
    }
  }
});

test("short queries prioritize useful matches and tolerate accents, prefixes and typos", () => {
  for (const [phrase, id] of [
    ["¿CUANTO LE DOY?", "porciones/saber-cuanto-necesita"],
    ["precio envio", "entrega/costo-envio"],
    ["pago", "comprar/metodos-de-pago"],
    ["SINPE", "comprar/metodos-de-pago"],
    ["desconglar", "preparar/descongelar-correctamente"],
    ["desconglear", "preparar/descongelar-correctamente"],
    ["descong", "preparar/descongelar-correctamente"],
    ["mi gato no come", "salud/ayuno-en-gatos"],
    ["mi gato no quiere comer la comida nueva", "cambio/gato-no-quiere-comer"],
    ["cuánto dura en la refri", "preparar/duracion-refrigeracion"],
    ["gatos", "gatos"],
  ]) assert.equal(searchTopics(phrase)[0]?.id, id, phrase);
  assert.ok(searchTopics("microbiota").some((result) => result.id.endsWith("/cambio-de-un-dia-para-otro")));
  for (const phrase of ["¿?", "zzzz", "mi perro no come", "mi pedido llegó descongelado"]) {
    assert.deepEqual(searchTopics(phrase), [], phrase);
  }
});
