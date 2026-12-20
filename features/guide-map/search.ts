import { findGuideAnswer, phraseKey } from "@/features/faq/lib/customer-guide";
import { normalizeFaqText } from "@/features/faq/lib/normalize";
import { byId, entries, topics } from "./topics";

export type Result = { id: string; name: string; parent: string; topicId: string };

export const index: Result[] = topics.map((topic) => ({
  id: topic.id,
  topicId: topic.id,
  name: topic.label,
  parent: topic.path ? "Recorrido" : "Tema",
}));

const filler = new Set("a al como con cual cuando cuanto de del el en es hay la las le lo los me mi mis para puedo que se si su un una y".split(" "));

function words(text: string) {
  return phraseKey(text).split(" ").filter((word) => word && !filler.has(word));
}

function documentFor(result: Result, labels: string[], content = "") {
  const titles = [result.name, ...labels];
  const phrases = titles.map(phraseKey);
  return {
    result, phrases, titles,
    terms: [...new Set(phrases.flatMap(words))],
    body: new Set(words(content)),
  };
}

const topicDocuments = index.map((result, i) =>
  documentFor(result, [topics[i].name, result.id.replaceAll("-", " ")]),
);
const answerDocuments = new Map(
  entries.map(({ id, topicId, label, name, aliases, question }) => {
    const parent = topics.find((topic) => topic.id === topicId)!.name;
    const body = question.answer_blocks.flatMap((block) => [block.text, ...block.items]).join(" ");
    return [id, documentFor(
      { id: `${topicId}/${id}`, name: label, parent, topicId },
      [name, question.question, ...aliases, ...question.search_terms], body,
    )] as const;
  }),
);
const documents = [...topicDocuments, ...answerDocuments.values()];

// Only offer a continuation from the selected question's actual wording.
export function completionFor(query: string, result?: Result) {
  const text = query.replace(/^¿/, "");
  if (!result || text.length < 2 || text !== text.trimStart()) return "";
  const doc = documents.find((doc) => doc.result === result);
  const prefix = normalizeFaqText(text);
  for (const title of doc?.titles ?? []) {
    const option = title.replace(/^¿|\?$/g, "");
    if (normalizeFaqText(option) === prefix) return "";
    if (option.length > text.length && normalizeFaqText(option.slice(0, text.length)) === prefix) {
      return option.slice(text.length);
    }
  }
  return "";
}

// Limit typo tolerance to a single edit in a substantial title word.
// Short words, numbers and words found only in the answer must match literally.
function oneEdit(a: string, b: string) {
  if (a.length < 5 || Math.abs(a.length - b.length) > 1 || /\d/.test(a + b)) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) return a.slice(i + Number(a.length > b.length)) === b.slice(i + Number(b.length > a.length));
  return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

function scoreWord(word: string, doc: (typeof documents)[number]): number {
  if (doc.terms.includes(word)) return 12;
  if (doc.terms.some((term) => term.startsWith(word))) return 8;
  if (doc.terms.some((term) => oneEdit(word, term))) return 5;
  return doc.body.has(word) ? 1 : 0;
}

export function searchTopics(query: string) {
  const key = phraseKey(query);
  if (!key) return [];
  const exact = findGuideAnswer(query);
  const entry = exact && byId.get(exact.id);
  if (entry) {
    return [entry.id, ...entry.related].map((id) => answerDocuments.get(id)!.result);
  }
  const terms = [...new Set(words(key))];
  const matches = [];
  const negative = terms.includes("no");
  for (const doc of documents) {
    const { result, phrases } = doc;
    const same = phrases.includes(key);
    const starts = phrases.some((phrase) => phrase.startsWith(key));
    if (negative && !doc.terms.includes("no")) continue;
    const weights = terms.map((term) => scoreWord(term, doc));
    if (!same && !starts && (!weights.length || weights.includes(0))) continue;
    if (!same && !starts && weights.every((weight) => weight === 1) && terms.length > 1) continue;
    const score = (same ? 300 : starts ? 80 : 0) + Number(result.id !== result.topicId)
      + weights.reduce((sum, weight) => sum + weight, 0);
    matches.push({ result, score });
  }
  return matches.sort((a, b) => b.score - a.score).slice(0, 7).map(({ result }) => result);
}
