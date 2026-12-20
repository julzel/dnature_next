import { guideAnswers, guidePaths, guideTopics } from "@/features/faq/lib/customer-guide";

// Short map labels leave room for tapping. Search and the reader use full questions.
const names: Record<string, string> = {
  "complete-vs-mezclas": "Qué elegir",
  "gatos-pueden-comer": "Para gatos",
  "cachorros-y-gatitos": "Cachorros y gatitos",
  "mascotas-senior": "Mayores",
  "ingredientes-de-las-dietas": "Ingredientes",
  "proteinas-disponibles": "Proteínas",
  "natural-vs-concentrado": "Concentrado",
  "saber-cuanto-necesita": "Ración diaria",
  "cantidad-diaria": "Por comida",
  "frecuencia-perros-gatos": "Frecuencia",
  "factores-de-la-racion": "Ajustes",
  "costo-alimentacion": "Precios",
  "presentaciones-pequenas": "Tamaños",
  "hacer-pedido": "Hacer pedido",
  "metodos-de-pago": "Cómo pagar",
  "cambios-pedido": "Cambios",
  "pedidos-recurrentes": "Repetir pedido",
  "zonas-entrega": "Cobertura",
  "costo-envio": "Costo de envío",
  "dias-entrega": "Fechas",
  "retiro-de-pedido": "Retiro",
  "no-estoy-en-casa": "No estoy en casa",
  "almacenar-comida": "Guardar",
  "descongelar-correctamente": "Descongelar",
  "duracion-refrigeracion": "Duración",
  "volver-a-congelar": "Recongelar",
  "comida-danada": "¿Se dañó?",
  "calentar-comida": "Calentar",
  "cocinar-dieta": "Cocinar",
  "como-hacer-transicion": "Primer plato",
  "transicion-gato-concentrado": "Cambio en gatos",
  "combinar-con-concentrado": "Mezclar",
  "tiempo-de-adaptacion": "Adaptación",
  "gato-no-quiere-comer": "Rechazo",
  "rotar-proteinas": "Rotar proteínas",
  "ayuno-en-gatos": "Mi gato no come",
  "problemas-digestivos": "Digestión",
  "alergias-intolerancias": "Alergias",
  "cristales-estruvita": "Cristales",
  "come-tierra": "Come tierra",
  "agregar-suplementos": "Suplementos",
  "suplementos-articulaciones": "Articulaciones",
  "planes-personalizados": "Asesoría",
  "diferencia-perros-gatos": "Gatos y perros",
  "suplementos-para-gatos": "Suplementos",
  "dietas-balanceadas-completas": "Dieta completa",
  "alimentacion-diaria": "Todos los días",
  "edad-peso-dieta-cruda": "Edad y peso",
  "contienen-huesos": "Huesos",
  "contienen-visceras": "Órganos",
  "elegir-proteina": "Elegir proteína",
  "que-es-alimentacion-natural": "Comida natural",
  "natural-vs-barf": "BARF",
  "calculo-racion": "Cálculo",
  "sobrepeso": "Sobrepeso",
  "mascotas-esterilizadas": "Esterilización",
  "costo-vs-concentrado": "Comparar costos",
  "descuentos-cantidad": "Descuentos",
  "anticipacion-pedido": "Cuándo pedir",
  "entregas-domicilio": "A domicilio",
  "tiempo-descongelada": "Congelador",
  "balance-dieta-cocinada": "Nutrientes",
  "cambio-de-un-dia-para-otro": "Cambio gradual",
  "adaptar-alergias": "Alergias de piel",
  "piel-y-pelaje": "Piel y pelo",
  "espirulina": "Espirulina",
  "mejillon-labio-verde": "Mejillón",
  "necesidades-especificas": "A la medida",
  "costo-asesoria": "Costo de asesoría",
};

type Position = { name: string; x: number; y: number; depth: number };
const layout: Record<string, Position> = {
  elegir: { name: "Recetas", x: 21, y: 26, depth: 1.48 },
  porciones: { name: "Porciones", x: 77, y: 69, depth: 1.28 },
  comprar: { name: "Comprar", x: 49, y: 8, depth: .79 },
  entrega: { name: "Envíos", x: 27, y: 89, depth: .84 },
  preparar: { name: "Conservación", x: 23, y: 67, depth: 1.04 },
  cambio: { name: "Transición", x: 67, y: 90, depth: .95 },
  salud: { name: "Salud", x: 78, y: 20, depth: 1.11 },
  gatos: { name: "Para gatos", x: 55, y: 28, depth: .91 },
};

export const entries = guideTopics.flatMap((topic) =>
  topic.tasks.flatMap((task, slot) => [task, ...(task.details ?? [])].map((entry) => ({
    id: entry.answer_id,
    topicId: topic.id,
    slot,
    name: names[entry.answer_id] ?? entry.label,
    label: entry.label,
    aliases: entry.aliases ?? [],
    question: guideAnswers.get(entry.answer_id)!,
    related: [
      ...(entry !== task ? [task.answer_id] : []),
      ...(task.details ?? []).map((detail) => detail.answer_id).filter((id) => id !== entry.answer_id),
      ...(task.related ?? []),
    ],
  }))),
);

export const byId = new Map(entries.map((entry) => [entry.id, entry]));
export type Subtopic = (typeof entries)[number];
export type Topic = Position & { id: string; label: string; children: Subtopic[]; path: boolean };

const subjects: Topic[] = guideTopics.map(({ id, label, tasks }) => ({
  id, label, ...layout[id], path: false,
  children: tasks.map((task) => byId.get(task.answer_id)!),
}));

// A journey uses the same answers, in the order someone would need them.
const paths: Topic[] = guidePaths.map(({ id, label, answers }) => ({
  id, label, path: true,
  ...(layout[id] ?? { name: label, x: 50, y: 50, depth: 1 }),
  children: answers.map((answerId, slot) => ({ ...byId.get(answerId)!, slot })),
}));

export const topics = [...paths, ...subjects];
export const overview = topics.filter((topic) => layout[topic.id]);

export function getItem(topic: Topic | undefined, itemId: string) {
  if (!topic) return;
  if (topic.path) return topic.children.find(({ id }) => id === itemId);
  const entry = byId.get(itemId);
  if (entry?.topicId === topic.id) return entry;
}
