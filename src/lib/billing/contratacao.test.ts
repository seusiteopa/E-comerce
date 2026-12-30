import { describe, expect, it } from "vitest";
import { ehAssinatura, etapaIndice, etapaLabel, fimDoPeriodo, mensalCentsDe, parseValorReais, taxaGestaoCents, valorParaComecar } from "./contratacao";
import { paginaServico, precoCard, primeiroMesCents, servicos } from "@/data/servicos";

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
      "loja-virtual", "restaurante", "site", "imagens-videos", "redes-sociais", "gestao-anuncios", "curso", "aplicativo", "robo",
    ]);
  });

  it("páginas de vendas desta etapa existem e apontam para o briefing certo", () => {
    expect(paginaServico("loja-virtual")?.comecar[0].href).toBe("/pedido/loja");
    expect(paginaServico("site")?.comecar[0].href).toBe("/pedido/site");
    expect(paginaServico("restaurante")?.comecar[0].href).toBe("/criar-restaurante");
    expect(paginaServico("imagens-videos")?.comecar.map((c) => c.href)).toEqual(["/pedido/imagens", "/pedido/videos"]);
    expect(paginaServico("redes-sociais")?.comecar[0].href).toBe("/pedido/redes-sociais");
  });

  it("Etapa 3: páginas de redes, anúncios, robô e curso apontam ao briefing certo", () => {
    expect(paginaServico("gestao-anuncios")?.comecar[0].href).toBe("/pedido/gestao-anuncios");
    expect(paginaServico("robo")?.comecar[0].href).toBe("/pedido/robo");
    expect(paginaServico("curso")?.comecar[0].href).toBe("/pedido/curso");
    for (const slug of ["redes-sociais", "gestao-anuncios", "robo", "curso"]) {
      expect(servicos.find((s) => s.slug === slug)!.href).toBe(`/servicos/${slug}`);
    }
  });

  it("redes sociais R$ 49,90/mês, 1º mês R$ 4,99", () => {
    expect(mensalCentsDe("redes-sociais")).toBe(4990);
    expect(valorParaComecar("redes-sociais", null)?.amountCents).toBe(499);
  });

  it("gestão de anúncios: 20% do investimento, 90% OFF só na taxa do 1º mês", () => {
    expect(parseValorReais("600")).toBe(60000);
    expect(parseValorReais("1.500,00")).toBe(150000);
    expect(parseValorReais("")).toBeNull();
    expect(taxaGestaoCents(60000)).toBe(12000);
    expect(mensalCentsDe("gestao-anuncios", { investimentoCents: 60000 })).toBe(12000);
    expect(valorParaComecar("gestao-anuncios", null, { investimentoCents: 60000 })?.amountCents).toBe(1200);
    // Sem investimento informado, nada é cobrado.
    expect(valorParaComecar("gestao-anuncios", null)).toBeNull();
  });

  it("robô/curso sem preço configurado: valor a definir, não cobra; com preço, 90% OFF no 1º mês", () => {
    expect(ehAssinatura("robo")).toBe(true);
    expect(valorParaComecar("robo", null)).toBeNull();
    expect(valorParaComecar("curso", null, { configuradoCents: null })).toBeNull();
    expect(valorParaComecar("robo", null, { configuradoCents: 9990 })?.amountCents).toBe(999);
    const robo = servicos.find((s) => s.slug === "robo")!;
    expect(precoCard(robo, {}).preco).toContain("Valor a definir");
    expect(precoCard(robo, { robo: 9990 }).preco).toContain("99,90");
    expect(precoCard(robo, { robo: 9990 }).primeiroMes).toContain("90% OFF");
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
