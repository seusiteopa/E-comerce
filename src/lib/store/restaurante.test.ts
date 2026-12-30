import { describe, expect, it } from "vitest";
import { isRestaurante, restauranteConfig, restauranteSettings, rotulosTenant } from "./restaurante";

describe("restaurante", () => {
  it("identifica só o tipo restaurante", () => {
    expect(isRestaurante("restaurante")).toBe(true);
    expect(isRestaurante("loja")).toBe(false);
    expect(isRestaurante("digital")).toBe(false);
    expect(isRestaurante(null)).toBe(false);
  });

  it("config padrão: entrega e retirada ligadas, resto não informado", () => {
    const c = restauranteConfig({});
    expect(c).toEqual({
      entrega: true,
      retirada: true,
      tempoPreparoMin: null,
      pedidoMinimoCents: null,
      taxaEntregaCents: null,
      regiao: "",
      endereco: "",
    });
  });

  it("lê e grava a configuração sem perder valores", () => {
    const config = {
      entrega: true,
      retirada: false,
      tempoPreparoMin: 35,
      pedidoMinimoCents: 2500,
      taxaEntregaCents: 700,
      regiao: "Centro e Jardim Paulista, Indaiatuba",
      endereco: "Rua Exemplo, 123",
    };
    expect(restauranteConfig(restauranteSettings(config))).toEqual(config);
  });

  it("valor inválido vira não informado, nunca número inventado", () => {
    const c = restauranteConfig({ rest_tempo_preparo_min: "abc", rest_taxa_entrega_cents: "-5" });
    expect(c.tempoPreparoMin).toBeNull();
    expect(c.taxaEntregaCents).toBeNull();
  });

  it("rótulos de restaurante falam cardápio; loja continua loja", () => {
    expect(rotulosTenant("restaurante").catalogo).toBe("Cardápio");
    expect(rotulosTenant("loja").catalogo).toBe("Catálogo");
  });
});
