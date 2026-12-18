import { expect, test } from "@playwright/test";

const imageUrl = "https://images.ctfassets.net/vyl67gce90hn/6s0ulvyltbZ7pSGEujm6BT/7ba356a4deed19234e05b92865c1d2a6/oreja_resss.jpg";
const items = [
  { sku: "a", parentSku: "a", name: "Bocados de res deshidratados", category: "Deshidratados", presentation: "80 g", quantity: 2, price: 3950, path: "/producto/a", imageUrl },
  { sku: "b", parentSku: "b", name: "Complemento de ejemplo", category: "Complementos", presentation: "50 g", quantity: 1, price: 2850, path: "/producto/b", imageUrl },
];

test("header cart edits stay on the current page with a pinned link to the full cart", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 500 });
  await page.goto("/nosotros");
  await page.evaluate((items) => localStorage.setItem("dnature.cart.v1", JSON.stringify(items)), items);
  await page.reload();
  const toggle = page.getByRole("button", { name: "Carrito, 3 productos" });
  await toggle.click();
  const drawer = page.getByRole("dialog", { name: "Tu carrito" });
  await expect(drawer).toContainText("₡10 750");
  await drawer.press("Escape");
  await expect(toggle).toBeFocused();
  await toggle.click();
  const link = drawer.getByRole("link", { name: "Ver carrito" });
  const firstItem = drawer.getByRole("listitem").filter({ hasText: items[0].name });
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height: 500 });
    const name = (await firstItem.getByRole("heading").boundingBox())!;
    const quantity = (await firstItem.getByRole("spinbutton").boundingBox())!;
    expect(name.y + name.height).toBeLessThan(quantity.y);
    await expect(link).toBeInViewport();
  }
  await page.setViewportSize({ width: 360, height: 500 });
  await expect(link).toBeInViewport();
  const top = (await link.boundingBox())!.y;
  const remove = drawer.getByRole("button", { name: /Quitar Complemento/ });
  await remove.scrollIntoViewIfNeeded();
  expect((await link.boundingBox())!.y).toBe(top);
  await remove.click();
  await expect(drawer).toHaveText(/Subtotal de productos\s*₡7 900/);
  await expect(page).toHaveURL(/\/nosotros$/);
  await link.click();
  await expect(page).toHaveURL(/\/carrito$/);
  await expect(drawer).toBeHidden();
  await expect(page.getByRole("heading", { name: "Productos seleccionados (2)" })).toBeVisible();
});

test("the cart drawer slides right before closing when motion is enabled", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript((items) => localStorage.setItem("dnature.cart.v1", JSON.stringify(items)), items);
  await page.goto("/nosotros");
  const toggle = page.getByRole("button", { name: "Carrito, 3 productos" });
  const drawer = page.getByRole("dialog", { name: "Tu carrito" });
  await toggle.click();
  await expect(drawer.getByRole("link", { name: "Ver carrito" })).toBeVisible();

  const slide = await drawer.evaluate(async (element: HTMLDialogElement) => {
    await Promise.all(element.getAnimations().map((animation) => animation.finished));
    element.querySelector("button")?.click();
    const transition = element.getAnimations().find(
      (animation) => animation instanceof CSSTransition && animation.transitionProperty === "transform",
    );
    const duration = transition?.effect?.getComputedTiming().activeDuration;
    if (!transition || typeof duration !== "number") return null;

    transition.currentTime = duration / 2;
    return { open: element.open, offset: new DOMMatrix(getComputedStyle(element).transform).m41, duration };
  });
  expect(slide?.open).toBe(true);
  expect(slide?.offset).toBeGreaterThan(0);
  expect(slide?.duration).toBe(180);
  await expect(drawer).toBeHidden();
  await expect(toggle).toBeFocused();
});

test("responsive cart overview and steps preserve customer input", async ({ page }, testInfo) => {
  await page.addInitScript((items) => localStorage.setItem("dnature.cart.v1", JSON.stringify(items)), items);
  await page.goto("/carrito");
  await expect(page.getByRole("heading", { name: "Productos seleccionados (3)" })).toBeVisible();
  const summary = page.getByRole("complementary", { name: "Resumen de compra" });
  await expect(summary).toContainText("₡10 750");
  await expect(summary).toContainText("₡1 398");
  await expect(summary).toContainText("₡12 148");
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const productsBox = await page.getByRole("region", { name: "Productos seleccionados (3)" }).boundingBox();
    const summaryBox = await summary.boundingBox();
    if (width >= 1024) expect(summaryBox!.x).toBeGreaterThan(productsBox!.x + productsBox!.width);
    else expect(summaryBox!.y).toBeGreaterThan(productsBox!.y + productsBox!.height);
    if (width === 1440 || width === 390) await page.screenshot({ path: testInfo.outputPath(`cart-${width}.png`), fullPage: true });
  }
  await page.getByRole("button", { name: "Continuar al pedido" }).click();
  await expect(page.getByRole("heading", { name: "Completa tu pedido" })).toBeFocused();
  await expect(page.locator('[aria-current="step"]')).toHaveText("02Datos y entrega");
  await page.getByLabel("Nombre completo", { exact: true }).fill("Ana Pérez");
  await page.getByRole("navigation", { name: "Pasos del pedido" }).getByRole("button", { name: /Carrito/ }).click();
  await expect(page.getByRole("heading", { name: "Productos seleccionados (3)" })).toBeFocused();
  await page.getByRole("button", { name: "Continuar al pedido" }).click();
  await expect(page.getByLabel("Nombre completo", { exact: true })).toHaveValue("Ana Pérez");
  await page.getByRole("navigation", { name: "Pasos del pedido" }).getByRole("button", { name: /Carrito/ }).click();
  await page.getByRole("button", { name: /Quitar Bocados/ }).click();
  await expect(page.getByRole("heading", { name: "Productos seleccionados (1)" })).toBeVisible();
});
