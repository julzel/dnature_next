import { GuideMap } from "@/features/guide-map/guide-map";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata = pageMetadata({
  path: "/guia-interactiva",
  title: "Guía interactiva",
  description: "Buscá respuestas sobre las recetas de DNAture, las porciones, la entrega y la preparación de la comida de tu perro o gato.",
  indexable: false,
});

export default function InteractiveGuidePage() {
  return <GuideMap />;
}
