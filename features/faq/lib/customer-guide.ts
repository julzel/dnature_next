import guide from "../data/customer-guide.json";
import faq from "../data/faq.json";
import { normalizeFaqText } from "./normalize";

type Entry = { label: string; answer_id: string; aliases?: string[] };
type Task = Entry & { details?: Entry[]; related?: string[] };
type Topic = { id: string; label: string; tasks: Task[] };

export const guideTopics: Topic[] = guide.topics;

export function phraseKey(text: string) {
  return normalizeFaqText(text).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export const guidePaths = guide.paths;
export const guideAnswers = new Map(faq.questions.map((question) => [question.id, question]));
const duplicates = new Map(Object.entries(guide.duplicate_of));
const phrases = new Map<string, string>();

for (const question of faq.questions) {
  phrases.set(phraseKey(question.question), duplicates.get(question.id) ?? question.id);
}

for (const topic of guideTopics) {
  for (const task of topic.tasks) {
    for (const entry of [task, ...(task.details ?? [])]) {
      for (const phrase of [entry.label, ...(entry.aliases ?? [])]) {
        phrases.set(phraseKey(phrase), entry.answer_id);
      }
    }
  }
}

/** Only explicit phrases bypass browsing. Unrecognized requests have no direct answer. */
export function findGuideAnswer(query: string) {
  const id = phrases.get(phraseKey(query));
  return id ? guideAnswers.get(id) : undefined;
}
