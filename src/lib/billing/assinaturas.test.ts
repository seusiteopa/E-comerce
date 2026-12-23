import { describe, expect, it } from "vitest";
import {
  REGUA_PADRAO, diasParaFimDoPrimeiroMes, passoDaReguaDevido, podePagar,
  proximaCobranca, renderReguaTemplate, statusAssinatura, whatsappDigits,
} from "@/lib/billing/assinaturas";
import { ga4MeasurementValido, montarFunil, origemDoReferrer } from "@/lib/analytics/eventos";

describe("statusAssinatura", () => {
  const hoje = "2026-12-23";
  it("1º mês com desconto até o vencimento", () => {
    expect(statusAssinatura({ status: "primeiro_mes", next_charge_at: "2027-01-10" }, hoje)).toBe("primeiro_mes");
  });
  it("atrasada depois do vencimento e suspensa após a tolerância da régua", () => {
    expect(statusAssinatura({ status: "ativa", next_charge_at: "2026-12-20" }, hoje)).toBe("atrasada");
    expect(statusAssinatura({ status: "ativa", next_charge_at: "2026-12-10" }, hoje)).toBe("suspensa");
    expect(statusAssinatura({ status: "ativa", next_charge_at: "2026-12-10" }, hoje, { suspendAfterDays: 30 })).toBe("atrasada");
  });
  it("cancelada/suspensa gravadas e aguardando pagamento não mudam pela data", () => {
    expect(statusAssinatura({ status: "cancelada", next_charge_at: "2026-12-01" }, hoje)).toBe("cancelada");
    expect(statusAssinatura({ status: "aguardando_pagamento", next_charge_at: "2026-12-01" }, hoje)).toBe("aguardando_pagamento");
  });
  it("loja antiga sem próxima cobrança não vira atrasada sozinha", () => {
    expect(statusAssinatura({ status: "ativa", next_charge_at: null, origin: "legado" }, hoje)).toBe("ativa");
  });
});

describe("proximaCobranca e podePagar", () => {
  it("1º mês com 90% OFF antes de pagar; mensalidade normal depois", () => {
    const base = { monthly_amount_cents: 8990, first_month_amount_cents: 899, next_charge_at: "2027-01-23" };
    expect(proximaCobranca({ ...base, status: "aguardando_pagamento" })).toEqual({ tipo: "primeiro_mes", amountCents: 899, dueDate: "2027-01-23" });
    expect(proximaCobranca({ ...base, status: "atrasada" }).amountCents).toBe(8990);
  });
  it("pagar/reativar só quando aguardando, atrasada ou suspensa", () => {
    expect(podePagar("atrasada")).toBe(true);
    expect(podePagar("suspensa")).toBe(true);
    expect(podePagar("ativa")).toBe(false);
    expect(podePagar("primeiro_mes")).toBe(false);
  });
  it("dias para o fim do 1º mês", () => {
    expect(diasParaFimDoPrimeiroMes({ status: "primeiro_mes", next_charge_at: "2026-12-30" }, "2026-12-23")).toBe(7);
    expect(diasParaFimDoPrimeiroMes({ status: "ativa", next_charge_at: "2026-12-30" }, "2026-12-23")).toBeNull();
  });
});

describe("régua de cobrança", () => {
  it("aviso do fim do 1º mês substitui o aviso genérico", () => {
    const passo = passoDaReguaDevido({ status: "primeiro_mes", next_charge_at: "2026-12-26" }, REGUA_PADRAO, "2026-12-23");
    expect(passo?.key).toBe("fim_primeiro_mes");
  });
  it("passo mais avançado devido: vencimento, atraso e suspensão", () => {
    const sub = { status: "ativa", next_charge_at: "2026-12-23" };
    expect(passoDaReguaDevido(sub, REGUA_PADRAO, "2026-12-20")?.key).toBe("aviso_antes");
    expect(passoDaReguaDevido(sub, REGUA_PADRAO, "2026-12-23")?.key).toBe("vencimento");
    expect(passoDaReguaDevido(sub, REGUA_PADRAO, "2026-12-25")?.key).toBe("atraso");
    expect(passoDaReguaDevido(sub, REGUA_PADRAO, "2026-12-31")?.key).toBe("suspensao");
    expect(passoDaReguaDevido(sub, REGUA_PADRAO, "2026-12-10")).toBeNull();
  });
  it("cancelada ou sem vencimento não entra na régua; passo desligado é ignorado", () => {
    expect(passoDaReguaDevido({ status: "cancelada", next_charge_at: "2026-12-23" }, REGUA_PADRAO, "2026-12-31")).toBeNull();
    const semAtraso = REGUA_PADRAO.map((s) => (s.key === "atraso" ? { ...s, enabled: false } : s));
    expect(passoDaReguaDevido({ status: "ativa", next_charge_at: "2026-12-23" }, semAtraso, "2026-12-25")?.key).toBe("vencimento");
  });
  it("renderiza placeholders e valida WhatsApp", () => {
    expect(renderReguaTemplate("Olá {nome}, {servico} {valor} vence {vencimento}: {link}",
      { nome: "Ana", servico: "Loja virtual", valor: "R$ 89,90", vencimento: "23/12/2026", link: "https://x" }))
      .toBe("Olá Ana, Loja virtual R$ 89,90 vence 23/12/2026: https://x");
    expect(whatsappDigits("(19) 99999-0000")).toBe("5519999990000");
    expect(whatsappDigits("123")).toBeNull();
  });
});

describe("funil e GA4", () => {
  it("monta o funil com conversões sem inventar base", () => {
    const funil = montarFunil({ visita: 100, cadastro: 20, login: 15, briefing: 5, criacao: 4, compra: 2, assinatura: 1 });
    expect(funil.map((f) => f.event)).toEqual(["visita", "cadastro", "login", "briefing", "criacao", "compra", "assinatura"]);
    expect(funil[1].conversaoAnterior).toBe(20);
    expect(funil[6].conversaoVisitas).toBe(1);
    expect(montarFunil({})[1].conversaoAnterior).toBeNull();
  });
  it("origem e IDs do GA4", () => {
    expect(origemDoReferrer("https://www.google.com/search")).toBe("google.com");
    expect(origemDoReferrer(null)).toBe("Direto / sem origem");
    expect(ga4MeasurementValido("G-ABC123XYZ")).toBe(true);
    expect(ga4MeasurementValido("UA-123")).toBe(false);
  });
});
