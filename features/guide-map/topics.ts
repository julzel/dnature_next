// Fictional stories for the three-level navigation demo.
export const topics = [
  {
    id: "recetas", name: "Recetas", x: 18, y: 27, depth: 1.46,
    children: [
      { id: "sabores", name: "Sabores", text: "Luna olfatea tres platos imaginarios. El primero huele a mar, el segundo a bosque y el tercero a una tarde de lluvia." },
      { id: "ingredientes", name: "Ingredientes", text: "La receta de Nube tiene un ingrediente secreto. Cada vez que se abre el frasco, la cocina se llena de pequeñas estrellas." },
      { id: "texturas", name: "Texturas", text: "En el menú de hoy hay copos de nube, migas de luna y una montaña de crujientes meteoritos." },
    ],
  },
  {
    id: "comprar", name: "Comprar", x: 48, y: 10, depth: 0.74,
    children: [
      { id: "pedido", name: "Mi pedido", text: "Milo armó su primera canasta. Antes de salir de la tienda espacial, agregó un plato para su compañero de viaje." },
      { id: "envio", name: "Envío", text: "El paquete de Luna ya cruzó la Vía Láctea. Su próxima parada es una pequeña casa con techo azul." },
      { id: "retiro", name: "Retiro", text: "La estación de las estrellas guarda una caja con el nombre de Coco. Su cola empieza a moverse apenas ve el letrero." },
    ],
  },
  {
    id: "gatos", name: "Para gatos", x: 81, y: 24, depth: 1.03,
    children: [
      { id: "gatitos", name: "Gatitos", text: "Dos gatitos llegaron a la cocina. Uno investiga el plato y el otro persigue su reflejo en el piso." },
      { id: "rutina", name: "Rutina", text: "Cada mañana, cuando la última estrella se apaga, Mía salta de la ventana y despierta a toda la casa." },
      { id: "gustos", name: "Preferencias", text: "A Orión le gusta su rincón junto a la ventana. Desde ahí puede vigilar el jardín sin perder de vista su plato." },
    ],
  },
  {
    id: "porciones", name: "Porciones", x: 81, y: 70, depth: 1.23,
    children: [
      { id: "cantidad", name: "Cantidad", text: "Bruno encontró la balanza de la nave. En este planeta todo parece pesar la mitad, incluso su enorme plato." },
      { id: "peso", name: "Peso", text: "Una pequeña estrella cayó en la balanza. La aguja dio una vuelta completa y se detuvo justo en la Luna." },
      { id: "horarios", name: "Horarios", text: "El reloj de la cocina perdió las agujas. Por suerte, Sol siempre aparece en el momento exacto de la cena." },
    ],
  },
  {
    id: "primer-plato", name: "Primer plato", x: 52, y: 88, depth: 0.88,
    children: [
      { id: "preparar", name: "Preparar", text: "En la cocina de la nave, Leo espera atento. Con el primer sonido de la cuchara, sus orejas se levantan." },
      { id: "servir", name: "Servir", text: "El plato de la capitana Mora flota en gravedad cero. Por fin consigue atraparlo con las dos patas." },
      { id: "transicion", name: "Transición", text: "Hoy hay un aroma nuevo en la cocina. Lila se acerca con curiosidad y da una vuelta alrededor de su plato." },
    ],
  },
  {
    id: "conservacion", name: "Conservación", x: 20, y: 72, depth: 0.96,
    children: [
      { id: "congelar", name: "Congelar", text: "Detrás de la puerta del congelador, Coco descubre un pequeño planeta de hielo cubierto de huellas." },
      { id: "descongelar", name: "Descongelar", text: "Una estrella de hielo se derrite en la cocina de Luna. Cuando cae la última gota, aparece un mensaje en el cristal." },
      { id: "duracion", name: "Duración", text: "En el planeta de Nube, un día dura dos amaneceres. Para llevar la cuenta, dibuja un sol en cada envase." },
    ],
  },
] as const;

export type Topic = (typeof topics)[number];
export type Subtopic = Topic["children"][number];

function normalize(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("es").trim();
}

const entries = topics.flatMap((topic) => [
  { name: topic.name, id: topic.id, parent: "" },
  ...topic.children.map((item) => ({
    name: item.name, id: `${topic.id}/${item.id}`, parent: topic.name,
  })),
]);

export function searchTopics(query: string) {
  const words = normalize(query).split(/\s+/);
  return entries.filter(({ name, parent }) =>
    words.every((word) => normalize(`${parent} ${name}`).includes(word)),
  );
}
