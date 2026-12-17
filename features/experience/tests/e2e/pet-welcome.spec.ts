import { expect, test } from "@playwright/test";
import { VISIT_STORAGE_KEY } from "../../data/visit-preference";

for (const reducedMotion of ["reduce", "no-preference"] as const) {
  test(`the hero offers both paths and opens the first question directly (${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto("/", { waitUntil: "commit" });
    const hero = page.locator('[data-section="hero"]');
    const guide = hero.getByRole("link", { name: "Visita guiada" });
    const section = page.locator("#experiencia-personalizada");
    await expect(section.getByRole("button", { name: "Gato", exact: true })).toBeVisible();
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(hero.getByRole("link", { name: "Explorar productos" })).toHaveAttribute("href", "/productos");
    await guide.focus();
    await guide.press("Enter");
    await expect(page).toHaveURL(/#experiencia-personalizada$/);
    await expect(section).toBeInViewport();
    await expect(section).toContainText("cuatro paquetes");
    await expect(section).toContainText("consulta individual");
    await expect(section.getByRole("link", { name: "Prefiero explorar" })).toHaveAttribute("href", "/productos");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  });
}

test("exploration leads to the store without creating a profile", async ({ page }) => {
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.getByRole("button", { name: "Perro", exact: true })).toBeVisible();
  await page.locator('[data-section="hero"]').getByRole("link", { name: "Explorar productos" }).click();
  await expect(page).toHaveURL(/\/productos$/);
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), VISIT_STORAGE_KEY)).toEqual({ version: 1, visit: "explore" });
});
