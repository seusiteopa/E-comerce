import { describe, expect, it } from "vitest";
import { etapaIndice, etapaLabel, fimDoPeriodo, valorParaComecar } from "./contratacao";
import { paginaServico, primeiroMesCents, servicos } from "@/data/servicos";

describe("preços definidos da contratação", () => {
  it("1º mês com 90% OFF: loja R$ 8,99 e site R$ 2,99", () => {
    expect(primeiroMesCents(8990)).toBe(899);
    expect(primeiroMesCents(2990)).toBe(299);
    expect(primeiroMesCents(4990)).toBe(499);
  });

  it("assinatura cobra o 1º mês com desconto; pacote só com orçamento fechado", () => {
    expect(valorParaComecar("loja", null)?.amountCents).toBe(899);
    expect(valorParaComecar("site", null)?.amountCents).toBe(299);
    expect(valorParaComecar("imagens", null)).toBeNull();
    expect(valorParaComecar("videos", 15000)).toEqual({
      tipo: "pacote",
      amountCents: 15000,
      descricao: "Pacote de vídeos Vecorion",
    });
  });

  it("cards da home/índice mostram preço e 90% OFF e levam às páginas de vendas da etapa", () => {
    const loja = servicos.find((s) => s.slug === "loja-virtual")!;
    expect(loja.preco).toContain("89,90");
    expect(loja.primeiroMes).toContain("90% OFF");
    expect(loja.href).toBe("/servicos/loja-virtual");
    expect(servicos.find((s) => s.slug === "site")!.href).toBe("/servicos/site");
    expect(servicos.find((s) => s.slug === "imagens-videos")!.href).toBe("/servicos/imagens-videos");
    // Todos os serviços aparecem, mesmo os da Etapa 3.
    expect(servicos.map((s) => s.slug)).toEqual([
      "loja-virtual", "site", "imagens-videos", "redes-sociais", "gestao-anuncios", "curso", "robo",
    ]);
  });

  it("páginas de vendas desta etapa existem e apontam para o briefing certo", () => {
    expect(paginaServico("loja-virtual")?.comecar[0].href).toBe("/pedido/loja");
    expect(paginaServico("site")?.comecar[0].href).toBe("/pedido/site");
    expect(paginaServico("imagens-videos")?.comecar.map((c) => c.href)).toEqual(["/pedido/imagens", "/pedido/videos"]);
    expect(paginaServico("redes-sociais")).toBeUndefined();
  });
});

describe("etapas do card do pedido", () => {
  it("análise → produção → conferir → pronto/publicado", () => {
    expect(etapaLabel("briefing")).toBe("Em análise");
    expect(etapaLabel("producao")).toBe("Em produção");
    expect(etapaLabel("publicado")).toBe("Pronto / publicado");
    expect(etapaIndice("briefing")).toBeLessThan(etapaIndice("producao"));
    expect(etapaIndice("producao")).toBeLessThan(etapaIndice("publicado"));
  });

  it("fim do período é um mês depois, sem estourar o mês curto", () => {
    expect(fimDoPeriodo("2026-12-23T12:00:00Z")).toBe("2027-01-23");
    expect(fimDoPeriodo("2027-01-31T12:00:00Z")).toBe("2027-02-28");
  });
});
