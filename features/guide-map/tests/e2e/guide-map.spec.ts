import { test, expect } from "@playwright/test";

const path = "/guia-interactiva";

test("follow the three levels and zoom out one level or all the way", async ({ page }) => {
  await page.goto(path);
  const map = page.getByRole("main");
  await expect(map).toHaveAttribute("data-level", "overview");
  await page.getByRole("link", { name: "Conservación" }).click();
  await expect(map).toHaveAttribute("data-level", "topic");
  await page.getByRole("link", { name: "Descongelar" }).click();
  await expect(page.getByRole("article", { name: "Descongelar" })).toBeVisible();
  await page.getByRole("link", { name: "Atrás" }).click();
  await expect(map).toHaveAttribute("data-level", "topic");
  await page.getByRole("link", { name: "Duración" }).click();
  await page.getByRole("link", { name: "Ver todo" }).click();
  await expect(page.getByRole("searchbox")).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("article", { name: "Duración" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("article", { name: "Duración" })).toBeVisible();
});

test("search by topic, subtopic, or index and recover from an empty result", async ({ page }) => {
  await page.goto(path);
  const input = page.getByRole("searchbox");
  await input.fill("zzzz");
  await expect(page.getByRole("status")).toContainText("No encontramos");
  await page.getByRole("button", { name: "Borrar búsqueda" }).click();
  await expect(input).toBeFocused();
  await input.fill("CONSERVACION");
  await input.press("Enter");
  await expect(page.getByRole("main")).toHaveAttribute("data-level", "topic");
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(input).toBeFocused();
  await input.fill("envio");
  await page.getByRole("link", { name: /Envío/ }).click();
  await expect(page.getByRole("article", { name: "Envío" })).toBeVisible();
  await page.getByRole("link", { name: "Ver todo" }).click();
  await page.getByRole("button", { name: "Índice", exact: true }).click();
  await page.getByRole("link", { name: "Para gatos" }).click();
  await expect(page.getByRole("link", { name: "Gatitos" })).toBeVisible();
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

test("all six labels are reachable in portrait and landscape", async ({ page }) => {
  await page.goto(path);
  for (const [width, height] of [[320, 568], [390, 844], [844, 390]]) {
    await page.setViewportSize({ width, height });
    for (const name of ["Recetas", "Comprar", "Para gatos", "Porciones", "Primer plato", "Conservación"]) {
      await page.getByRole("link", { name }).locator("span").click({ trial: true, timeout: 2000 });
    }
  }
});
