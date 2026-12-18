import type { Page } from "@playwright/test";

export async function choose(page: Page, name: string, value: string) {
  const native = page.locator(`select[name="${name}"]`);
  const id = (await native.getAttribute("id"))!.replace(/-native$/, "");
  await page.locator(`[id="${id}"]`).click();
  const label = await native.locator(`option[value="${value}"]`).textContent();
  await page.getByRole("option", { name: label!, exact: true }).click();
}
export async function essentials(page: Page, id = "pet-1", weight = "20") {
  const age = page.getByLabel("Edad en años", { exact: true });
  if (await age.isEditable()) await age.fill("3");
  await page.getByLabel("Peso actual en kg").fill(weight);
  await choose(page, `${id}.lifeStage`, "adult");
  await choose(page, `${id}.neutered`, "yes");
}
export async function answer(page: Page, id = "pet-1") {
  await essentials(page, id);
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  for (const [key, value] of Object.entries({ body: "ideal", activity: "normal", behavior: "calm", brachycephaly: "no" })) await choose(page, `${id}.${key}`, value);
  await page.getByRole("button", { name: "Continuar", exact: true }).click();
  for (const [key, value] of Object.entries({ health: "healthy", allergyStatus: "no", goal: "wellness" })) await choose(page, `${id}.${key}`, value);
  await page.getByRole("button", { name: /Revisar sus datos|Continuar con/ }).click();
}
