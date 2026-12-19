import { GuideMap } from "@/features/guide-map/guide-map";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata = pageMetadata({
  path: "/guia-interactiva",
  title: "Guía interactiva",
  description: "Explorá una constelación de temas en esta demostración interactiva de DNAture.",
  indexable: false,
});

export default function InteractiveGuidePage() {
  return <GuideMap />;
}
