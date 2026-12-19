import { expect, test, type Page } from "@playwright/test";
import { PET_STORAGE_KEY } from "@/features/experience/data/pet-storage";
import { DRAFT_KEY, quoteRequestSchema, reviewReason } from "../../lib/intake";
import { previewQuote } from "../fixtures/quote-preview";

async function results(page: Page, multiple = false, unavailable = false, tobyAllergyStatus = "no") {
  const pets = [
    { id: "pet-1", name: "Luna", species: "dog", breed: "Labrador Retriever" },
    { id: "pet-2", name: "Toby", species: "dog", breed: "Yorkshire Terrier" },
    { id: "cat", name: "Milo", species: "cat", breed: "Mestizo" },
  ].slice(0, multiple ? 3 : 1);
  await page.addInitScript(({ pets, key, draftKey, tobyAllergyStatus }) => {
    localStorage.setItem(key, JSON.stringify({ version: 1, pets }));
    const draft: Record<string, string> = { _step: String(pets.length === 1 ? 3 : 7), days: "28" };
    for (const pet of pets) {
      draft[`${pet.id}._identity`] = JSON.stringify(pet);
      for (const [key, value] of Object.entries({ age: "3", weight: pet.id === "pet-2" ? "5" : "20", lifeStage: "adult", neutered: "yes", body: "ideal", activity: "normal", behavior: "calm", brachycephaly: "no", health: "healthy", allergyStatus: "no", goal: "wellness", meals: "2" })) draft[`${pet.id}.${key}`] = value;
    }
    if (pets.some(({ id }) => id === "pet-2")) draft["pet-2.allergyStatus"] = tobyAllergyStatus;
    sessionStorage.setItem(draftKey, JSON.stringify(draft));
  }, { pets, key: PET_STORAGE_KEY, draftKey: DRAFT_KEY, tobyAllergyStatus });
  const quote = { ...previewQuote, pets: previewQuote.pets.slice(0, multiple ? 3 : 1).map((pet) => ({ ...pet, packages: unavailable ? pet.packages.map((pack) => ({ ...pack, ready: false, lines: [], total: 0, subtotal: 0, iva: 0, issues: ["Sin productos con existencias suficientes."] })) : pet.packages })) };
  await page.route("**/api/feeding/quote", (route) => {
    const request = quoteRequestSchema.parse(route.request().postDataJSON());
    const pets = request.pets.map((pet) => {
      const sample = quote.pets.find(({ id }) => id === pet.id)!;
      if (pet.species === "cat") return sample;
      const review = reviewReason(pet);
      return review ? { ...sample, review, dailyGrams: null, rawDailyGrams: null, packages: [] } : sample;
    });
    return route.fulfill({ json: { ...quote, pets } });
  });
  await page.goto("/mi-dnature/mis-mascotas");
  await page.getByRole("button", { name: "Estimar porción y ver paquetes" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(multiple ? "Cada mascota, su propio plan." : "Hecho para Luna.");
}

test("personalized package comparison keeps details accessible and enquiries accurate on every screen", async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await results(page);
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(page.getByText("600 g", { exact: true })).toBeVisible();
  await expect(page.getByText("300 g por comida", { exact: true })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(4);
  const base = page.getByRole("article", { name: "Paquete Base", exact: true });
  const premium = page.getByRole("article", { name: "Paquete Premium", exact: true });
  await expect(base.getByRole("link", { name: "Complete de res" })).not.toBeVisible();
  await expect(premium.getByText("Por completar", { exact: true })).toBeVisible();
  await expect(premium.getByRole("link", { name: /Pedir paquete/ })).toHaveCount(0);
  await expect(premium.getByRole("button", { name: /al carrito/ })).toHaveCount(0);
  await expect(base.getByRole("button", { name: /Agregar paquete Base al carrito/ })).toBeEnabled();
  const href = await base.getByRole("link", { name: /Pedir paquete Base/ }).getAttribute("href");
  expect(new URL(href!).searchParams.get("text")).toContain("17 × Complete de res");
  await page.screenshot({ path: testInfo.outputPath("packages-desktop.png"), fullPage: true });
  const disclosure = base.locator("summary").filter({ hasText: "Ver productos y cantidades" });
  await disclosure.focus(); await page.keyboard.press("Enter");
  await expect(base.getByRole("link", { name: "Complete de res" })).toBeVisible();
  await expect(base.getByText("IVA (13%)", { exact: true })).toBeVisible();
  await premium.locator("summary").filter({ hasText: "Qué falta confirmar" }).click();
  await expect(premium.getByText(/Probiótico: confirmar existencias/)).toBeVisible();
  for (const width of [320, 390, 768, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await disclosure.click();
  const functionalChoice = page.getByRole("radio", { name: /^Funcional/ });
  await functionalChoice.check();
  await expect(page.getByRole("article", { name: "Paquete Funcional", exact: true })).toBeVisible();
  await expect(base).not.toBeVisible();
  await functionalChoice.press("ArrowRight");
  await expect(page.getByRole("article", { name: "Paquete Masticación", exact: true })).toBeVisible();
  await page.getByRole("radio", { name: /^Base/ }).check();
  await page.getByRole("heading", { level: 1 }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath("packages-mobile.png"), fullPage: true });
  await page.addStyleTag({ content: "body { zoom: 2; }" });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test("switching pets separates quotes and referrals and preserves answers for editing", async ({ page }) => {
  await results(page, true);
  const switcher = page.getByRole("combobox", { name: "Ver la propuesta de" });
  await switcher.click(); await page.getByRole("option", { name: "Toby", exact: true }).click();
  await expect(page.getByRole("region", { name: "Plan de Toby", exact: true })).toBeVisible();
  await expect(page.getByText("150 g", { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Plan de Luna", exact: true })).toHaveCount(0);
  await expect(page.getByText(/g por comida/)).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Plan de Toby", exact: true }).locator("img")).toHaveAttribute("src", "/images/pets/yorkshire-terrier.svg");
  await switcher.click(); await page.getByRole("option", { name: "Milo", exact: true }).click();
  await expect(page.getByRole("link", { name: "Consultar con DNAture" })).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(0);
  await page.getByRole("button", { name: "Editar respuestas y recalcular" }).click();
  await expect(page.getByRole("article", { name: "Información de Luna" })).toContainText("20 kg");
  await page.getByRole("tab", { name: /Toby/ }).click();
  await expect(page.getByRole("article", { name: "Información de Toby" })).toContainText("5 kg");
});

test("unavailable packages remain review enquiries with explicit partial totals", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  await results(page, false, true);
  await expect(page.getByRole("article")).toHaveCount(4);
  await expect(page.getByRole("link", { name: /Pedir paquete/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Revisar paquete/ })).toHaveCount(4);
  await expect(page.getByRole("article").getByText("Por completar", { exact: true })).toHaveCount(4);
});

test("correcting one pet’s allergy answer keeps the other pets’ estimates and reopens the corrected pet", async ({ page }) => {
  await results(page, true, false, "unknown");
  await expect(page.getByRole("region", { name: "Paquetes para Luna" })).toBeVisible();
  const switcher = page.getByRole("combobox", { name: "Ver la propuesta de" });
  await switcher.click();
  await page.getByRole("option", { name: "Toby", exact: true }).click();
  const toby = page.getByRole("region", { name: "Plan de Toby" });
  await expect(toby.getByText(/Marcaste «No lo sé»/)).toBeVisible();
  await expect(page.getByRole("region", { name: "Paquetes para Toby" })).toHaveCount(0);
  await toby.getByRole("button", { name: "Corregir respuesta de alergias" }).click();
  const form = page.getByRole("form", { name: "Últimos detalles · Toby" });
  await form.getByRole("combobox", { name: "¿Tiene alergias o restricciones alimentarias?" }).click();
  await page.getByRole("listbox").getByRole("option", { name: "No", exact: true }).click();
  await form.getByRole("button", { name: "Guardar y revisar" }).click();
  const correction = page.waitForRequest("**/api/feeding/quote");
  await page.getByRole("button", { name: "Estimar porción y ver paquetes" }).click();
  expect((await correction).postDataJSON().pets.map(({ id }: { id: string }) => id)).toEqual(["pet-2"]);
  await expect(toby.getByText("150 g", { exact: true })).toBeVisible();
  await expect(toby.getByRole("region", { name: "Paquetes para Toby" })).toBeVisible();
  await switcher.click();
  await page.getByRole("option", { name: "Luna", exact: true }).click();
  await expect(page.getByRole("region", { name: "Paquetes para Luna" })).toBeVisible();
});

test("the condition guide closes independently inside the feeding drawer and applies the chosen silhouette", async ({ page }) => {
  await results(page);
  await page.getByRole("button", { name: "Ver mis mascotas" }).click();
  await page.getByRole("button", { name: "Actualizar datos de Luna" }).click();
  await page.getByRole("button", { name: "Editar su día a día de Luna" }).click();
  const field = page.getByRole("combobox", { name: "Condición corporal", exact: true });
  const info = page.getByRole("button", { name: "Guía de condición corporal" });
  const guide = page.getByRole("dialog", { name: /Qué silueta/ });
  await info.focus();
  await info.press("Enter");
  await expect(guide.getByRole("button", { name: "Peso ideal" })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(info).toBeFocused();
  await expect(field).toHaveText("Peso ideal");
  await info.click();
  await guide.getByRole("button", { name: "Sobrepeso" }).click();
  await expect(guide).toBeHidden();
  await expect(field).toHaveText("Sobrepeso");
  await expect(page.locator('select[name="pet-1.body"]')).toHaveValue("overweight");
});

test("returning visitors can reopen saved portions and packages in a new tab without a quote request", async ({ page, context }) => {
  await results(page, true);
  await page.getByRole("button", { name: "Ver mis mascotas" }).click();
  await expect(page.getByRole("heading", { name: "Mis mascotas", level: 1 })).toBeFocused();

  const returning = await context.newPage();
  const quoteRequests: string[] = [];
  await returning.route("**/api/feeding/quote", (route) => {
    quoteRequests.push(route.request().url());
    return route.abort();
  });
  await returning.goto("/mi-dnature/mis-mascotas");
  await expect(returning.getByRole("heading", { name: "Mis mascotas", level: 1 })).toBeVisible();
  const luna = returning.getByRole("article", { name: "Perfil de Luna", exact: true });
  const toby = returning.getByRole("article", { name: "Perfil de Toby", exact: true });
  await expect(luna.getByText("600 g", { exact: true })).toBeVisible();
  await expect(toby.getByText("150 g", { exact: true })).toBeVisible();
  await expect(returning.getByRole("article", { name: "Perfil de Milo" })).toContainText("Revisión individual");
  await toby.getByText("Ver paquetes guardados").click();
  const packages = toby.getByRole("region", { name: "Paquetes para Toby" });
  await expect(packages).toContainText("Propuesta del");
  await expect(packages.locator('a[aria-label*="Consultar paquete Base"]')).toHaveAttribute("href", /propuesta\+guardada/);
  for (const width of [320, 390, 1024]) {
    await returning.setViewportSize({ width, height: 844 });
    await expect.poll(() => returning.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await returning.getByRole("button", { name: "Actualizar datos de Toby" }).click();
  const editor = returning.getByRole("dialog", { name: "Alimentación de Toby" });
  await editor.getByRole("button", { name: "Guardar datos de alimentación" }).click();
  await expect(editor).toBeHidden();
  await expect(toby.getByText("150 g", { exact: true })).toBeVisible();
  expect(quoteRequests).toEqual([]);
});

test("returning visitors can add and edit pets in the drawer without losing saved portions", async ({ page, context }) => {
  await results(page, true);
  await page.getByRole("button", { name: "Ver mis mascotas" }).click();
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: "no-preference" });

  const edit = page.getByRole("button", { name: "Editar perfil de Toby" });
  await edit.click();
  const editDrawer = page.getByRole("dialog", { name: "Editar perfil de Toby" });
  await expect(editDrawer.getByRole("heading", { name: "Editar perfil de Toby" })).toBeFocused();
  await expect(editDrawer.getByRole("combobox", { name: "Raza" })).toHaveValue("Yorkshire Terrier");
  await page.keyboard.press("Escape");
  await expect(editDrawer).toBeHidden();
  await expect(edit).toBeFocused();

  await edit.click();
  await editDrawer.getByLabel("Nombre de tu mascota").fill("Tobías");
  await editDrawer.getByRole("button", { name: "Guardar perfil" }).click();
  await expect(editDrawer).toBeHidden();
  await expect(page.getByRole("article", { name: "Perfil de Tobías", exact: true })).toContainText("150 g");

  await page.getByRole("button", { name: "Agregar mascota", exact: true }).click();
  const addDrawer = page.getByRole("dialog", { name: "Agregar mascota" });
  await expect(addDrawer).toBeVisible();
  await expect.poll(() => addDrawer.evaluate((panel) => Math.round(panel.getBoundingClientRect().bottom))).toBe(800);
  await addDrawer.getByRole("radio", { name: "Perro", exact: true }).check();
  await addDrawer.getByLabel("Nombre de tu mascota").fill("Nina");
  await addDrawer.getByRole("combobox", { name: "Raza" }).fill("border");
  await addDrawer.getByRole("option", { name: /^Border Collie/ }).click();
  await addDrawer.getByRole("button", { name: "Guardar perfil" }).click();
  await expect(addDrawer).toBeHidden();
  const nina = page.getByRole("article", { name: "Perfil de Nina", exact: true });
  await expect(nina).toContainText("Perfil de alimentación pendiente");
  await expect(nina).toBeFocused();

  await nina.getByRole("button", { name: "Completar perfil de Nina" }).click();
  const feeding = page.getByRole("dialog", { name: "Alimentación de Nina" });
  await expect(feeding.getByRole("form", { name: "Datos esenciales · Nina" })).toBeVisible();
  await feeding.getByRole("combobox", { name: "Etapa de vida" }).click();
  await feeding.getByRole("option", { name: "Adulto", exact: true }).click();
  await expect(feeding.getByRole("combobox", { name: "Etapa de vida" })).toHaveText("Adulto");
  await feeding.getByRole("button", { name: "Cerrar panel" }).click();
  await expect(feeding).toBeHidden();

  const revisit = await context.newPage();
  await revisit.goto("/mi-dnature/mis-mascotas");
  await expect(revisit.getByRole("article", { name: "Perfil de Nina", exact: true })).toContainText("Border Collie");
  await expect(revisit.getByRole("article", { name: "Perfil de Tobías", exact: true })).toContainText("150 g");
});

test("one household quote keeps individual portions and resets the price after a selection changes", async ({ page }, testInfo) => {
  await results(page, true);
  const planner = page.getByRole("region", { name: "Compra familiar", exact: true });
  await expect(planner.getByRole("combobox", { name: "Milo" })).toHaveCount(0);
  const requests: unknown[] = [];
  await page.route("**/api/feeding/quote", (route) => {
    const input = route.request().postDataJSON();
    requests.push(input.selections.map(({ pet, choice }: { pet: { id: string }; choice: string }) => [pet.id, choice]));
    return route.fulfill({ json: {
      engineVersion: previewQuote.engineVersion, ready: true, days: input.days, issues: [],
      lines: previewQuote.pets[0].packages[0].lines, packagingSavings: 10000,
      portions: [{ id: "pet-1", name: "Luna", mix: 600, complement: 0, packageName: "Base", notes: [] },
        { id: "pet-2", name: "Toby", mix: 150, complement: 0, packageName: "Base", notes: [] }],
      mixes: [{ name: "Complete de res", required: 21000, remaining: 0 }],
      totals: { subtotal: 77000, discount: 2310, iva: 9710, total: 84400, delivery: null },
    } });
  });
  await planner.getByRole("button", { name: "Calcular compra familiar" }).click();
  await expect(planner.getByRole("status").getByText("₡84 400", { exact: true })).toBeVisible();
  expect(requests).toEqual([[["pet-1", "base"], ["pet-2", "base"]]]);
  await expect(planner.getByText("Descuento por monto")).toBeVisible();
  await expect(planner.getByText("150 g de mezcla al día")).toBeVisible();
  const add = planner.getByRole("button", { name: "Agregar compra familiar al carrito" });
  await expect(add).toBeVisible();
  await planner.screenshot({ path: testInfo.outputPath("household.png") });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await planner.getByRole("combobox", { name: "Toby" }).click();
  await page.getByRole("option", { name: "No incluir" }).click();
  await expect(add).toHaveCount(0);
  await expect(planner.getByRole("button", { name: "Calcular compra familiar" })).toBeDisabled();
});

test("price changes require confirmation and a later stock failure leaves the cart untouched", async ({page}) => {
  await results(page);
  const base = page.getByRole("article", { name:"Paquete Base", exact:true });
  const updated = structuredClone(previewQuote);
  const pack = updated.pets[0].packages[0];
  pack.lines[0].price += 100;
  pack.subtotal += 1700;
  pack.iva = Math.round(pack.subtotal * .13);
  pack.total = pack.subtotal + pack.iva;
  await page.route("**/api/feeding/quote", route => route.fulfill({json:updated}));
  await base.getByRole("button",{name:"Agregar paquete Base al carrito"}).click();
  await expect(base.getByText(/Cambió tu propuesta/)).toBeVisible();
  pack.ready = false;
  pack.issues = ["No hay existencias suficientes."];
  await base.getByRole("button",{name:"Confirmar propuesta actualizada"}).click();
  await expect(base.getByRole("alert")).toContainText("No hay existencias suficientes.");
  await expect(base.getByRole("alert")).toContainText("No se agregó ningún producto.");
});

test("a returning guest can review a saved estimate against the real catalog and add the updated package", async ({page}) => {
  test.skip(process.env.DNATURE_LIVE_CATALOG !== "1", "Requires the read-only catalog credentials.");
  test.setTimeout(90_000);
  await results(page);
  await page.getByRole("button", {name:"Ver mis mascotas"}).click();
  await page.unroute("**/api/feeding/quote");
  await page.getByText("Ver paquetes guardados").click();
  const base = page.getByRole("article", {name:"Paquete Base",exact:true});
  await base.getByRole("button",{name:"Agregar paquete Base al carrito"}).click();
  const confirm = base.getByRole("button",{name:"Confirmar propuesta actualizada"});
  await expect(confirm).toBeVisible({timeout:25_000});
  expect(await page.evaluate(()=>localStorage.getItem("dnature.cart.v1"))).toBeNull();
  await confirm.click();
  await expect(base.getByText("Paquete agregado.", {exact:false})).toBeVisible({timeout:35_000});
  const items = await page.evaluate(()=>JSON.parse(localStorage.getItem("dnature.cart.v1") ?? "[]"));
  expect(items.length).toBeGreaterThan(0);
  expect(items.every((item:{price:number;quantity:number})=>item.price>0&&item.quantity>0)).toBeTruthy();
  await base.getByRole("link",{name:"Ver carrito",exact:true}).click();
  await expect(page).toHaveURL(/\/carrito$/);
});
