import contact from "@/features/contact/data/contact.json";
import { formatCatalogPrice } from "@/features/catalog/lib/catalog-money";
import type { FeedingPackage, FeedingResult } from "./result";

export function dailyBreakdown({ mixDailyGrams, complementDailyGrams }: Pick<FeedingPackage, "mixDailyGrams" | "complementDailyGrams">) {
  const mix = `${mixDailyGrams} g de mezcla`;
  return complementDailyGrams > 0 ? `${mix} + ${complementDailyGrams} g de complemento` : mix;
}

const introductions: Record<string, { label: string; description: string }> = {
  base: { label: "La base de su rutina", description: "Una propuesta sencilla para empezar con su alimentación diaria." },
  functional: { label: "Un poco más en su día", description: "Su base de alimentación, con suplementos, probióticos y snacks." },
  chewing: { label: "Variedad en su porción", description: "Combina la mezcla con complementos de fórmula en su ración diaria." },
  premium: { label: "La propuesta más amplia", description: "Reúne complementos, suplementos, probióticos y snacks alrededor de su base." },
};

export function packageIntroduction(pack: FeedingPackage) {
  return introductions[pack.id] ?? { label: "Su propuesta", description: "Productos y cantidades según su perfil." };
}

/** Summarize actual quoted lines, including the engine's different snack roles. */
export function packageContents(pack: FeedingPackage): string[] {
  return [...new Set(pack.lines.map((line) => line.role.startsWith("Snack") ? "Snacks" : line.role))];
}

/** A customer-initiated enquiry, never an order confirmation or an automatic send. */
export function packageWhatsAppUrl(pack: FeedingPackage, pet: FeedingResult, days: number, savedDate?: string): string {
  const message = [
    savedDate ? `Hola, quisiera confirmar el paquete ${pack.name} para ${pet.name}, de la propuesta guardada el ${savedDate}.` : pack.ready ? `Hola, me interesa el paquete ${pack.name} de DNAture para ${pet.name}.` : `Hola, quisiera revisar el paquete ${pack.name} para ${pet.name} antes de elegirlo.`,
    `Período: ${days} días. Porción estimada: ${pet.dailyGrams} g al día.`,
    ...pack.lines.map((line) => `${line.quantity} × ${line.name} · ${line.presentation} (${line.sku}): ${formatCatalogPrice(line.price * line.quantity)}`),
    `Productos${pack.ready ? "" : " cotizados (parcial)"}: ${formatCatalogPrice(pack.subtotal)}`,
    ...(pack.discount ? [`Descuento por monto −${formatCatalogPrice(pack.discount)}`] : []),
    `IVA (13%): ${formatCatalogPrice(pack.iva)}`,
    `${pack.ready ? "Total estimado" : "Total parcial; paquete incompleto"}: ${formatCatalogPrice(pack.total)}. Envío no incluido.`,
    ...(!pack.ready ? ["Pendiente de revisión:", ...pack.issues] : []),
    "Quisiera confirmar los productos, sus pautas de uso, la disponibilidad y el costo de entrega. Esta consulta no confirma una compra.",
  ].join("\n");
  const url = new URL(contact.whatsapp.url);
  url.searchParams.set("text", message);
  return url.toString();
}

export function packageReviewReason(pack: FeedingPackage) {
  const codes = new Set(pack.commercialIssues?.map(issue => issue.code));
  if (codes.has("SNACK_BUDGET_EXCEEDED")) return "Los snacks superan el presupuesto de este período. Consultanos antes de elegir.";
  if (codes.has("INSUFFICIENT_STOCK")) return "No hay suficientes unidades para completar el paquete.";
  if (codes.has("UNKNOWN_AVAILABILITY")) return "Falta confirmar las existencias de una presentación.";
  if (codes.has("MISSING_PRICE")) return "Falta confirmar el precio de una presentación.";
  if (codes.has("INACTIVE_OFFER")) return "Una presentación ya no está disponible.";
  if (codes.has("SNACK_KIT_REQUIRED") || codes.has("MISSING_COMPONENT")) return "Falta un producto compatible para este paquete.";
  return "Hay productos o pautas por confirmar.";
}
