import { describe, expect, it } from "vitest";
import {
  comissaoCents,
  montarLancamentos,
  percentualDaAgencia,
  percentualValido,
  periodoLabel,
  resumirExtrato,
} from "./comissao";

describe("percentual configurável da comissão", () => {
  it("vazio = a definir (null), nunca inventa valor", () => {
    expect(percentualValido(null)).toBeNull();
    expect(percentualValido("")).toBeNull();
    expect(percentualDaAgencia(null, null)).toBeNull();
  });

  it("usa o percentual da agência; sem ele, o geral", () => {
    expect(percentualDaAgencia(10, 5)).toBe(10);
    expect(percentualDaAgencia(null, 5)).toBe(5);
    expect(percentualDaAgencia("7,5", null)).toBe(7.5);
  });

  it("rejeita percentual fora de 0–100", () => {
    expect(percentualValido(101)).toBeNull();
    expect(percentualValido(-1)).toBeNull();
    expect(percentualValido("abc")).toBeNull();
  });
});

describe("cálculo e janela da carteira", () => {
  const fontes = [
    { sourceKind: "assinatura" as const, sourceId: "a1", description: "Loja", baseAmountCents: 8990, referenceAt: "2026-12-10T12:00:00Z" },
    { sourceKind: "venda_loja" as const, sourceId: "o1", description: "Venda", baseAmountCents: 10000, referenceAt: "2026-11-01T12:00:00Z" },
    { sourceKind: "pacote" as const, sourceId: "p1", description: "Pacote", baseAmountCents: 5000, referenceAt: "2027-02-01T12:00:00Z" },
  ];

  it("sem percentual definido não calcula nada", () => {
    expect(montarLancamentos(fontes, null, { desde: "2026-12-01T00:00:00Z" })).toEqual([]);
  });

  it("só gera dentro da janela da carteira e arredonda ao centavo", () => {
    const out = montarLancamentos(fontes, 10, {
      desde: "2026-12-01T00:00:00Z",
      ate: "2027-01-15T00:00:00Z",
    });
    expect(out).toHaveLength(1);
    expect(out[0].sourceId).toBe("a1");
    expect(out[0].commissionCents).toBe(899);
    expect(comissaoCents(2990, 7.5)).toBe(224);
  });
});

describe("extrato", () => {
  it("resume por status sem contar cancelado no total", () => {
    const r = resumirExtrato([
      { status: "pendente", commission_cents: 899 },
      { status: "pago", commission_cents: 500 },
      { status: "cancelado", commission_cents: 300 },
    ]);
    expect(r).toMatchObject({ pendenteCents: 899, pagoCents: 500, canceladoCents: 300, totalCents: 1399, quantidade: 3 });
  });

  it("período legível", () => {
    expect(periodoLabel("2026-12-23T15:00:00Z")).toContain("2026");
    expect(periodoLabel("lixo")).toBe("—");
  });
});
