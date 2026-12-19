import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { PET_STORAGE_KEY } from "@/features/experience/data/pet-storage";
import { completePet } from "@/features/experience/tests/helpers/complete-pet";
import { DRAFT_KEY } from "@/features/feeding/lib/intake";
import { answer, choose } from "@/features/feeding/tests/helpers/answer-guide";

async function createAccount(page: Page) {
  const email = `${randomUUID()}@example.test`;
  await page.getByLabel("Tu nombre").fill("Camila");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill("Clave de prueba 2026");
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByRole("heading", { name: "Hola, Camila." })).toBeVisible();
  return email;
}

async function register(page: Page) {
  await page.goto("/mi-dnature");
  return createAccount(page);
}

test("first visit connects the homepage, live packages, optional registration and saved plan", async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  await page.goto("/");
  await page.locator('[data-section="hero"]').getByRole("link", { name: "Visita guiada" }).click();
  const section = page.locator("#experiencia-personalizada");
  await completePet(section, "Duna", "Perro");
  await section.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.getByRole("button", { name: "Conozcámoslos mejor" }).click();
  await answer(page);
  await page.getByRole("button", { name: "Estimar porción y ver paquetes" }).click();
  await expect(page.locator("article[data-ready]")).toHaveCount(4, { timeout: 25_000 });
  const available = page.locator('article[data-ready="true"]');
  const ready = await available.count();
  testInfo.annotations.push({ type: "complete packages", description: String(ready) });
  if (ready) {
    await page.getByRole("button", { name: /Agregar paquete/ }).first().click();
    await expect(page.getByRole("link", { name: "Ver carrito", exact: true })).toBeVisible({ timeout: 20_000 });
  } else {
    await expect(page.getByRole("link", { name: /Revisar paquete/ }).first()).toBeVisible();
  }
  await page.getByRole("link", { name: "Guardar en Mi DNAture", exact: true }).click();
  await createAccount(page);
  await page.getByRole("button", { name: "Guardar en mi cuenta" }).click();
  await expect(page.getByRole("heading", { name: "Duna", exact: true })).toBeVisible({ timeout: 25_000 });
  await page.getByRole("button", { name: "Alimentación", exact: true }).click();
  await expect(page.locator("article[data-ready]")).toHaveCount(4);
  if (ready) {
    await page.goto("/carrito");
    await page.getByRole("button", { name: "Continuar al pedido" }).click();
    await expect(page.getByLabel("Nombre completo", { exact: true })).toHaveValue("Camila");
  }
});

test("a customer's profile, journal and feeding plan survive sign-out and stay private", async ({ page, browser }, testInfo) => {
  test.setTimeout(60_000);
  const email = await register(page);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const dialog = page.getByRole("dialog");
  await button("Mi perfil").click();
  await dialog.getByLabel("Teléfono").fill("88888888");
  await dialog.getByLabel("Localidad").fill("San José");
  await button("Guardar mis datos").click();
  await expect(dialog).toBeHidden();

  await button("Agregar mascota").click();
  await dialog.getByLabel("Gato", { exact: true }).check();
  await dialog.getByLabel("Nombre de tu mascota").fill("Milo");
  await dialog.getByRole("combobox", { name: "Raza" }).focus();
  await page.getByRole("option", { name: /Mestizo/ }).first().click();
  await dialog.getByLabel("Fecha de nacimiento").fill("2022-01-21");
  await button("Guardar perfil").click();
  await button("Salud").click();
  await button("Registrar atención").click();
  await dialog.getByLabel("Nombre de la vacuna").fill("Control anual");
  await dialog.getByLabel("Próximo control").fill("2032-01-21");
  await button("Guardar registro").click();
  await expect(page.getByRole("heading", { name: "Control anual" })).toBeVisible();
  await button("Productos").click();
  await button("Registrar producto").click();
  await dialog.getByLabel("Nombre del producto").fill("Alimento de prueba");
  await dialog.getByLabel("Notas").fill("Le gustó");
  await button("Guardar registro").click();
  await button("Su historia").click();
  for (const value of ["4.1", "4.3"]) {
    await button("Agregar registro").click();
    await dialog.getByLabel("Tipo de registro").selectOption("weight");
    await dialog.getByLabel("Peso en kg").fill(value);
    await button("Guardar registro").click();
    await expect(dialog).toBeHidden();
  }
  await expect(page.getByRole("figure")).toContainText("+0.2 kg");
  await page.screenshot({ path: testInfo.outputPath("journal.png"), fullPage: true });
  for (const width of [320, 390, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await button("Crear su plan").click();
  await button("Revisar sus datos").click();
  await button("Estimar porción y ver paquetes").click();
  await expect(page.getByRole("link", { name: "Consultar con DNAture" })).toBeVisible();
  await button("Ver mis mascotas").click();
  const secondTab = await page.context().newPage();
  await secondTab.goto("/mi-dnature");
  await secondTab.getByRole("button", { name: "Su historia" }).click();
  await expect(secondTab.getByText("Le gustó")).toBeVisible();
  await button("Cerrar sesión").click();
  await expect(page.getByLabel("Correo electrónico")).toBeVisible();
  await expect(secondTab.getByLabel("Correo electrónico")).toBeVisible();
  await secondTab.close();
  await expect(page.getByText("Le gustó")).toHaveCount(0);
  await register(page);
  await expect(button("Milo")).toHaveCount(0);
  await expect(page.getByText("Le gustó")).toHaveCount(0);

  const other = await browser.newPage();
  await other.goto("/mi-dnature");
  await other.getByRole("button", { name: "Iniciar sesión" }).click();
  await other.getByLabel("Correo electrónico").fill(email);
  await other.getByLabel("Contraseña", { exact: true }).fill("Clave de prueba 2026");
  await other.getByRole("button", { name: "Iniciar sesión" }).click();
  await other.getByRole("button", { name: "Su historia" }).click();
  await expect(other.getByText("Le gustó")).toBeVisible();
  await other.getByRole("button", { name: "Mi perfil" }).click();
  await expect(other.getByLabel("Localidad")).toHaveValue("San José");
  await other.keyboard.press("Escape");
  await other.getByRole("button", { name: "Alimentación", exact: true }).click();
  await expect(other.getByRole("link", { name: "Consultar con DNAture" })).toBeVisible();
  await other.getByRole("button", { name: "Eliminar a Milo" }).click();
  await other.getByRole("button", { name: "Sí, eliminar" }).click();
  await expect(other.getByRole("heading", { name: "¿Quién te acompaña?" })).toBeVisible();
  await other.close();
});

test("guest profiles transfer only after confirmation, preserving the shared cart", async ({ page }) => {
  test.setTimeout(75_000);
  await page.goto("/mi-dnature");
  await page.evaluate((key) => {
    localStorage.setItem(key, JSON.stringify({ version: 1, pets: [{ id: "pet-1", name: "Sol", species: "dog", breed: "Beagle" }] }));
    localStorage.setItem("dnature.cart.v1", JSON.stringify([{ sku: "a", parentSku: "a", name: "Alimento de prueba", presentation: "80 g", quantity: 2, price: 3950, path: "/producto/a", imageUrl: null }]));
  }, PET_STORAGE_KEY);
  await register(page);
  await expect(page.getByRole("button", { name: "Sol", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Guardar en mi cuenta" }).click();
  await expect(page.getByRole("button", { name: "Sol", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Sol", exact: true })).toBeVisible();
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).pets, PET_STORAGE_KEY)).toEqual([]);
  await page.goto("/carrito");
  await page.getByRole("button", { name: "Continuar al pedido" }).click();
  await expect(page.getByLabel("Nombre completo", { exact: true })).toHaveValue("Camila");

  await page.goto("/mi-dnature");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const dialog = page.getByRole("dialog");
  await button("Editar perfil de Sol").click();
  await dialog.getByLabel("Fecha de nacimiento").fill("2022-03-10");
  await button("Guardar perfil").click();
  await expect(dialog).toBeHidden();
  await expect(button("Perfil")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "Perfil de Sol" })).toBeVisible();
  await button("Su historia").click();
  await button("Agregar registro").click();
  await dialog.getByLabel("Tipo de registro").selectOption("weight");
  await dialog.getByLabel("Peso en kg").fill("20");
  await button("Guardar registro").click();
  await expect(dialog).toBeHidden();
  await button("Crear su plan").click();
  const age = page.getByLabel("Edad en años");
  await expect(age).not.toHaveValue("");
  await expect(page.getByLabel("Peso actual en kg")).toHaveValue("20");
  await answer(page, (await age.getAttribute("name"))!.split(".")[0]);
  await button("Estimar porción y ver paquetes").click();
  await expect(page.getByRole("heading", { name: "Hecho para Sol." })).toBeVisible({ timeout: 25_000 });
  await page.reload();
  const bio = page.getByRole("complementary", { name: "Perfil de Sol" });
  await expect(bio).toContainText(/\d+ g al día/);
  await expect(bio).toContainText(/\d+ g de mezcla \+ \d+ g de complemento/);
  await button("Alimentación").click();
  await expect(page.locator("article[data-ready]")).toHaveCount(4);
  for (const width of [320, 840, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await button("Productos").click();
  await button("Registrar producto").click();
  await button("Buscar en el catálogo").click();
  const select = dialog.getByLabel("Productos DNAture");
  await expect(select).toBeVisible({ timeout: 20_000 });
  await select.selectOption({ index: 1 });
  await button("Guardar registro").click();
  await expect(page.getByRole("link", { name: "Ver producto", exact: true })).toHaveAttribute("href", /^\/producto\//);
});

test("Perfil imports partial answers and shares edits with the journal and guide before a quote", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/mi-dnature");
  await page.evaluate(({ storage, draft }) => {
    const pet = { id: "pet-1", name: "Lía", species: "dog", breed: "Beagle" };
    localStorage.setItem(storage, JSON.stringify({ version: 1, pets: [pet] }));
    sessionStorage.setItem(draft, JSON.stringify({
      "pet-1._identity": JSON.stringify(pet), "pet-1.age": "5", "pet-1.health": "condition",
      "pet-1.weight": "11", _step: "1",
    }));
  }, { storage: PET_STORAGE_KEY, draft: DRAFT_KEY });
  await createAccount(page);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const dialog = page.getByRole("dialog");
  await button("Guardar en mi cuenta").click();
  await expect(page.getByText("Tiene una condición o tratamiento", { exact: true })).toBeVisible();
  await button("Editar perfil de Lía").click();
  await expect(dialog.getByLabel("Edad en años", { exact: true })).toHaveValue("5");
  await dialog.getByLabel("Peso actual en kg").fill("12.5");
  await choose(page, "activity", "calm");
  await choose(page, "allergyStatus", "yes");
  await button("Guardar perfil").click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.getByRole("figure")).toContainText("+1.5 kg");
  await expect(page.getByText("Tranquila", { exact: true })).toBeVisible();
  await button("Crear su plan").click();
  const age = page.getByLabel("Edad en años", { exact: true });
  const id = (await age.getAttribute("name"))!.split(".")[0];
  await expect(page.getByLabel("Peso actual en kg")).toHaveValue("12.5");
  await age.fill("6");
  await choose(page, id + ".lifeStage", "adult");
  await choose(page, id + ".neutered", "yes");
  await button("Continuar").click();
  await expect(page.locator(`select[name="${id}.activity"]`)).toHaveValue("calm");
  await page.goto("/mis-mascotas");
  await expect(page.locator("dd").filter({ hasText: "6 años" })).toBeVisible();
  await expect(page.getByText("Tiene una condición o tratamiento", { exact: true })).toBeVisible();
  await expect(button("Crear su plan")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
