import { describe, expect, it } from "vitest";
import { cleanProductDescription, deliveryEstimateLabel, hasFreeShipping, needsOptionChoice } from "./display";

describe("hasFreeShipping / deliveryEstimateLabel", () => {
  it("eletrônico (categoria) tem frete grátis e prazo mesmo sem a coluna nova", () => {
    const p = { type: "fisico" as const, categorySlug: "eletronicos" };
    expect(hasFreeShipping(p)).toBe(true);
    expect(deliveryEstimateLabel(p)).toBe("Prazo de 4 a 7 semanas");
  });
  it("flag explícita manda: físico sem frete grátis não ganha selo", () => {
    const p = { type: "fisico" as const, categorySlug: "eletronicos", freeShipping: false };
    expect(hasFreeShipping(p)).toBe(false);
    expect(deliveryEstimateLabel(p)).toBeNull();
  });
  it("digital nunca tem selo de frete", () => {
    expect(hasFreeShipping({ type: "digital", categorySlug: "ebooks", freeShipping: true })).toBe(false);
  });
});

describe("needsOptionChoice", () => {
  it("variação única de estoque não é escolha (Comprar direto)", () => {
    expect(needsOptionChoice({ variations: [{ id: "1", attributes: {}, stock: 5, sku: "A" }] })).toBe(false);
  });
  it("tamanhos diferentes exigem escolha", () => {
    expect(
      needsOptionChoice({
        variations: [
          { id: "1", attributes: { tamanho: "3m" }, stock: 5, sku: "A" },
          { id: "2", attributes: { tamanho: "5m" }, stock: 5, sku: "B" },
        ],
      })
    ).toBe(true);
  });
  it("grupo de opções exige escolha", () => {
    expect(needsOptionChoice({ variations: [], hasOptions: true })).toBe(true);
  });
});

describe("cleanProductDescription", () => {
  it("tira preço repetido e envio físico do e-book", () => {
    const text = "Aprenda a vender.\nPreço: R$ 27,90\nEnvio para todo o Brasil.";
    expect(cleanProductDescription(text, "digital")).toBe("Aprenda a vender.");
  });
  it("corta o bloco de política do fim da descrição do eletrônico", () => {
    const text = "Projetor de galáxia.\n\nPolítica de troca e devolução: arrependimento em 7 dias...";
    expect(cleanProductDescription(text, "fisico")).toBe("Projetor de galáxia.");
  });
  it("não corta descrição comum", () => {
    const text = "Linha um.\nLinha dois com frete grátis embutido.";
    expect(cleanProductDescription(text, "fisico")).toBe(text);
  });
});
