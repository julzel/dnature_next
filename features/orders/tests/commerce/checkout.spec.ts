import { expect, test, type Page } from "@playwright/test";

async function addProduct(page: Page) {
  await page.goto("/producto/oreja-de-res-sin-pelo-deshidratada");
  const add = page.getByRole("button", { name: "Agregar al carrito", exact: true });
  await expect(add).toBeEnabled({ timeout: 45000 });
  await add.click();
  await expect(page.getByText("Producto agregado al carrito.", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: /Ver carrito/ }).click();
}
async function begin(page: Page) {
  await page.getByRole("button", { name: "Continuar al pedido" }).click();
  await expect(page.getByText(/Entorno de prueba/)).toBeVisible();
  await page.getByLabel("Nombre completo", { exact: true }).fill("Ana Pérez");
  await page.getByLabel("Teléfono de contacto", { exact: true }).fill("88888888");
}
async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}
test("guest can request a quote, switch to pickup, authenticate and view a private receipt", async ({
  page,
  browser,
}, info) => {
  await addProduct(page);
  await begin(page);
  await page.getByRole("radio", { name: /Entrega a domicilio/ }).check();
  await page.getByRole("radio", { name: /Fuera de la GAM/ }).check();
  for (const [label, value] of [
    ["Provincia", "Limón"],
    ["Cantón", "Limón"],
    ["Distrito", "Limón"],
    ["Dirección exacta y referencias", "Frente a la escuela"],
  ]) {
    await page.getByLabel(label, { exact: true }).fill(value);
  }
  await page.getByRole("button", { name: "Revisar cotización" }).click();
  await expect(page.getByRole("link", { name: /Enviar pedido por WhatsApp/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Simular pago/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Editar datos" }).click();
  await page.getByRole("radio", { name: /Retiro/ }).check();
  await page.getByRole("button", { name: "Continuar al pago" }).click();
  await page.getByLabel("Resultado de prueba").selectOption("challenge");
  await fits(page);
  await page.screenshot({ path: info.outputPath("payment.png"), fullPage: true });
  await page.getByRole("button", { name: /Simular pago de/ }).click();
  await page.getByRole("button", { name: "Aprobar prueba" }).click();
  await expect(page.getByText("Pago confirmado", { exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("dnature.cart.v1"))).toBe("[]");
  await fits(page);
  const stranger = await browser.newPage();
  await stranger.goto(page.url());
  await expect(stranger.getByText(/Ana Pérez/)).toHaveCount(0);
  await stranger.close();
  await page.getByRole("button", { name: "Volver a comprar" }).click();
  await expect(page.getByRole("link", { name: "Revisar mi carrito" })).toBeVisible();
});

test("a new customer can opt in to merge, save an address and retry a declined payment", async ({ page }) => {
  await addProduct(page);
  await page.goto("/mi-dnature");
  await page.getByLabel("Tu nombre").fill("Camila Castro");
  await page.getByLabel("Correo electrónico").fill(crypto.randomUUID() + "@example.test");
  await page.getByLabel("Contraseña", { exact: true }).fill("Clave de prueba 2026");
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await page.getByRole("button", { name: "Agregar mascota", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Gato", { exact: true }).check();
  await dialog.getByLabel("Nombre de tu mascota").fill("Milo");
  await dialog.getByRole("combobox", { name: "Raza" }).focus();
  await page
    .getByRole("option", { name: /Mestizo/ })
    .first()
    .click();
  await dialog.getByLabel("Fecha de nacimiento").fill("2022-01-21");
  await dialog.getByRole("button", { name: "Guardar perfil" }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("link", { name: "Mis direcciones" }).click();
  await page.getByLabel("Nombre de la dirección").fill("Casa");
  await page.getByRole("combobox", { name: "Zona", exact: true }).selectOption("gam");
  for (const [label, value] of [
    ["Provincia", "San José"],
    ["Cantón", "Montes de Oca"],
    ["Distrito", "San Pedro"],
    ["Dirección exacta y referencias", "Frente a la escuela"],
  ]) {
    await page.getByLabel(label, { exact: true }).fill(value);
  }
  await page.getByRole("button", { name: "Guardar dirección" }).click();
  await expect(page.getByRole("heading", { name: "Casa · Principal" })).toBeVisible();
  await fits(page);
  await page.goto("/carrito");
  await expect(page.getByRole("button", { name: "Continuar al pedido" })).toHaveCount(0);
  await page.getByRole("button", { name: "Combinar con mi carrito" }).click();
  await expect(page.getByText("Combinamos tus productos.")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Continuar al pedido" }).click();
  await expect(page.getByLabel("Nombre completo", { exact: true })).toHaveValue("Camila Castro");
  for (const scenario of ["declined", "success"]) {
    await expect(page.getByLabel("Dirección exacta y referencias", { exact: true })).toHaveValue(
      "Frente a la escuela",
    );
    await page.getByLabel("Teléfono de contacto", { exact: true }).fill("88888888");
    await page.getByRole("button", { name: "Continuar al pago" }).click();
    await page.getByLabel("Resultado de prueba").selectOption(scenario);
    await page.getByRole("button", { name: /Simular pago de/ }).click();
    if (scenario === "declined") {
      await expect(page.getByText("Pago rechazado", { exact: true })).toBeVisible();
      await page.getByRole("link", { name: "Volver a intentar" }).click();
    }
  }
  await expect(page.getByText("Pago confirmado", { exact: true })).toBeVisible();
  await page.getByRole("spinbutton", { name: "Unidades" }).fill("1");
  await page.getByRole("button", { name: "Guardar asignación" }).click();
  await expect(page.getByText("Milo · 1", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Mis pedidos", exact: true }).click();
  await expect(page.getByRole("link", { name: /Ver pedido DNA-/ })).toHaveCount(2);
  await fits(page);
  await page.goto("/mi-dnature");
  await page.getByRole("link", { name: "Productos comprados para Milo" }).click();
  await expect(page.getByRole("heading", { name: "Compras para Milo" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Ver pedido DNA-/ })).toHaveCount(1);
  await page.goto("/carrito");
  await expect(page.getByRole("heading", { name: "Tu carrito está vacío." })).toBeVisible();
});
