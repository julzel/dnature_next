"use server";

import { prepareCatalog } from "@/features/catalog/lib/browse-catalog";
import { getBrowseCatalogProducts } from "@/features/catalog/server/catalog";
import { commandSchema, type Command, type Household } from "../model";
import { applyChange, conflict } from "./change";
import { readHousehold, writeHousehold } from "./household";
import { currentCustomer } from "./session";

export async function getProductChoices() {
  try {
    const { listings } = prepareCatalog(await getBrowseCatalogProducts());
    return listings.map(({ name, path }) => ({ name, path })).sort((a, b) => a.name.localeCompare(b.name, "es"));
  } catch {
    return null;
  }
}

export async function saveChange(customerId: string, revision: number, input: Command): Promise<{ data: Household } | { error: string }> {
  try {
    const customer = await currentCustomer();
    if (!customer || customer.id !== customerId) return { error: "La sesión cambió. Volvé a iniciar sesión en Mi DNAture." };
    const parsed = commandSchema.safeParse(input);
    if (!parsed.success) return { error: "Revisá los datos y las fechas. El próximo control debe ser posterior al registro." };
    const data = await readHousehold(customer.id);
    if (data.revision !== revision) return { error: conflict };
    const error = await applyChange(data.pets, parsed.data);
    if (error) return { error };
    if (!await writeHousehold(customer.id, data, parsed.data.type==="remove"?parsed.data.id:undefined)) return { error: conflict };
    return { data: { ...data, revision: revision + 1 } };
  } catch {
    return { error: "No pudimos guardar los cambios. Tus datos siguen aquí. Intentá de nuevo." };
  }
}
