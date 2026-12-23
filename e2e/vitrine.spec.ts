import { test, expect } from "@playwright/test";

test("a home da plataforma é a vitrine de serviços com 90% OFF", async ({ page }) => {
  await page.goto("/inicio-plataforma");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("construídos pela Vecorion");
  await expect(page.getByText(/90% OFF no primeiro mês/i).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /criar minha loja/i }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Loja Vecorion" })).toBeVisible();
});

test("página de vendas da loja virtual mostra preço e leva ao briefing", async ({ page }) => {
  await page.goto("/servicos/loja-virtual");
  await expect(page.getByText(/R\$\s*8,99/).first()).toBeVisible();
  await expect(page.getByText(/89,90/).first()).toBeVisible();
  await page.getByRole("link", { name: /começar minha loja/i }).first().click();
  await expect(page).toHaveURL(/\/pedido\/loja/);
});

test("a página de entrada mostra e-mail e senha", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByLabel(/e-mail/i)).toBeVisible();
  await expect(page.getByLabel(/senha/i)).toBeVisible();
});

test("a vitrine da Vecorion abre sem erro", async ({ page }) => {
  const response = await page.goto("/lojas/vecorion");
  expect(response?.status()).toBeLessThan(400);
  await expect(page.locator("body")).not.toContainText("Application error");
});

test("o checkout mostra só Pix como forma de pagamento", async ({ page }) => {
  await page.goto("/lojas/vecorion/produtos/o-que-seu-corpo-esta-tentando-dizer");
  await page.getByRole("button", { name: /comprar agora/i }).first().click();
  await expect(page).toHaveURL(/checkout/);
  await expect(page.getByText("Pix", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Cartão de crédito")).toHaveCount(0);
  await expect(page.getByText("Boleto")).toHaveCount(0);
});
