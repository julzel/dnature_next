import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";

test("guest saves, filters, undoes and imports a product into a private account", async ({ page }) => {
  test.setTimeout(90000);
  page.setDefaultTimeout(10000);
  await page.goto("/productos");
  const heart = page.getByRole("button", { name: /^Favorito:/ }).first();
  await heart.click({ timeout: 30000 });
  await expect(heart).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Ver favoritos", exact: true }).click();
  await expect(page).toHaveURL(/\/favoritos$/);
  await expect(page.getByRole("heading", { name: "Mis favoritos" })).toBeVisible();
  await expect(heart).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 840 });
    await expect(heart).toBeEnabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.getByPlaceholder("Buscar favoritos").fill("xyznotfound");
  await expect(page).toHaveURL(/favoritos\?/);
  await page.getByRole("link", { name: "Limpiar filtros" }).click();
  await heart.click();
  await page.getByRole("button", { name: "Deshacer" }).click();
  await expect(heart).toBeEnabled();
  await page.getByRole("link", { name: "Crear cuenta", exact: true }).click();
  await page.getByLabel("Tu nombre").fill("Camila");
  await page.getByLabel("Correo electrónico").fill(randomUUID() + "@example.test");
  await page.getByLabel("Contraseña", { exact: true }).fill("Clave de prueba 2026");
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page).toHaveURL(/\/favoritos$/, { timeout: 20000 });
  await expect(heart).toBeEnabled({ timeout: 20000 });
  expect(await page.evaluate(() => localStorage.getItem("dnature.favorites.v1"))).toBe("[]");
  await page.reload();
  await expect(heart).toHaveAttribute("aria-pressed", "true");
  await heart.click();
  await expect(page.getByText("Todavía no tenés favoritos")).toBeVisible();
  await page.getByRole("button", { name: "Deshacer" }).click();
  await expect(heart).toBeEnabled();
  await page.goto("/mi-dnature");
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page.getByLabel("Correo electrónico")).toBeVisible();
  await page.goto("/favoritos");
  await expect(page.getByText("Todavía no tenés favoritos")).toBeVisible();
});
