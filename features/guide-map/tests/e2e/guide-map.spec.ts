import { test, expect } from "@playwright/test";

const path = "/guia-interactiva";

test("follow the three levels and zoom out one level or all the way", async ({ page }) => {
  await page.goto(path);
  const map = page.getByRole("main");
  await expect(map).toHaveAttribute("data-level", "overview");
  await page.getByRole("link", { name: "Conservación" }).click();
  await expect(map).toHaveAttribute("data-level", "topic");
  await page.getByRole("link", { name: "Descongelar" }).click();
  await expect(page.getByRole("article", { name: /Cómo lo descongelo/ })).toBeVisible();
  await expect(page.getByRole("article").getByRole("list").first()).toBeVisible();
  await expect(page.getByRole("link", { name: /CDC/ })).toBeVisible();
  await page.getByRole("link", { name: "Atrás" }).click();
  await expect(map).toHaveAttribute("data-level", "topic");
  await page.getByRole("link", { name: "Duración" }).click();
  await page.getByRole("link", { name: "Ver todo" }).click();
  await expect(page.getByRole("combobox")).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("article", { name: /Cuánto dura en la refri/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("article", { name: /Cuánto dura en la refri/ })).toBeVisible();
});

test("search by topic, subtopic, or index and recover from an empty result", async ({ page }) => {
  await page.goto(path);
  const input = page.getByRole("combobox");
  await input.fill("descong");
  await input.press("ArrowRight");
  await expect(input).toHaveValue("descongelar");
  await input.fill("zzzz");
  await expect(page.getByRole("status")).toContainText("No encontramos");
  await page.getByRole("button", { name: "Borrar búsqueda" }).click();
  await expect(input).toBeFocused();
  await input.fill("CONSERVACION");
  await input.press("Enter");
  await expect(page.getByRole("main")).toHaveAttribute("data-level", "topic");
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(input).toBeFocused();
  await input.fill("precio envio");
  await page.getByRole("option", { name: /Cuánto cuesta el envío/ }).click();
  await expect(page.getByRole("article", { name: /Cuánto cuesta el envío/ })).toBeVisible();
  await page.getByRole("link", { name: "Ver todo" }).click();
  await page.getByRole("button", { name: "Índice", exact: true }).click();
  await page.getByRole("option", { name: /Tengo un gato/ }).click();
  await expect(page.getByRole("link", { name: /Gatos y perros/ })).toBeVisible();
});

test("ranked results respond to keyboard navigation, reopen and lead to a related answer", async ({ page }) => {
  await page.goto(path);
  const input = page.getByRole("combobox");
  await input.fill("cuanto le doy");
  await expect(page.getByRole("option", { selected: true })).toContainText("¿Cuánto le doy al día?");
  await input.press("ArrowDown");
  await expect(page.getByRole("option", { selected: true })).toContainText("calculan");
  await input.press("Enter");
  await expect(page).toHaveURL(/#porciones\/calculo-racion$/);
  await expect(page.getByRole("article")).toContainText("calculadora");
  await expect(page.getByRole("link", { name: /Calcular la porción/ })).toHaveAttribute("href", "/calcular-porcion");
  await page.getByRole("link", { name: /Cuánto le sirvo/ }).click();
  await expect(page.getByRole("article")).toContainText("200 g");
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(input).toHaveValue("cuanto le doy");
  await input.press("Escape");
  await expect(page.getByRole("article")).toBeVisible();
  await expect(page.getByRole("button", { name: "Buscar" })).toBeFocused();
});

test("a guided journey advances through existing answers and returns to its map", async ({ page }) => {
  await page.goto(path);
  await page.getByRole("button", { name: "Índice" }).click();
  await page.getByRole("option", { name: /primera compra/ }).click();
  await page.getByRole("link", { name: /Qué elegir/ }).click();
  await expect(page.getByRole("article")).toContainText("WILD");
  await page.getByRole("link", { name: /Siguiente paso/ }).click();
  await expect(page.getByRole("article")).toContainText("2 de 8");
  await page.getByRole("link", { name: "Atrás" }).click();
  await expect(page).toHaveURL(/#primera-compra$/);
});

test("with motion enabled the field flies up, and partial results open the full answer", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(path);
  const input = page.getByRole("combobox");
  const start = await input.boundingBox();
  if (!start) throw new Error("Missing search field");
  await input.fill("desconglar");
  await expect.poll(async () => (await input.boundingBox())?.y).toBeLessThan(start.y - 80);
  await page.getByRole("option", { name: /Cómo lo descongelo/ }).click();
  await expect(page.getByRole("article")).toContainText("12 y 24 horas");
});

test("dragging a topic label moves the map without navigating", async ({ page }) => {
  await page.goto(path);
  const label = page.getByRole("link", { name: "Comprar" });
  const start = await label.boundingBox();
  if (!start) throw new Error("Missing label");
  const x = start.x + start.width / 2;
  const y = start.y + start.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 80, y + 65, { steps: 6 });
  await page.mouse.up();
  await expect(page.getByRole("main")).toHaveAttribute("data-level", "overview");
  await expect.poll(async () => (await label.boundingBox())?.x).toBeGreaterThan(start.x + 50);
  await page.getByRole("button", { name: "Centrar mapa" }).click();
  await expect.poll(async () => (await label.boundingBox())?.x).toBeCloseTo(start.x, 0);
});

test("all eight labels are reachable in portrait and landscape", async ({ page }) => {
  await page.goto(path);
  for (const [width, height] of [[320, 568], [390, 844], [844, 390]]) {
    await page.setViewportSize({ width, height });
    for (const name of ["Recetas", "Comprar", "Para gatos", "Porciones", "Transición", "Conservación", "Salud", "Envíos"]) {
      await page.getByRole("link", { name }).locator("span").click({ trial: true, timeout: 2000 });
    }
  }
});
