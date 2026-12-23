import { describe, expect, it } from "vitest";
import {
  appLiberado,
  estadoDoApp,
  instrucoesDns,
  manifestAppCliente,
  manifestLoja,
  manifestSistema,
  nomeCurtoApp,
  normalizarDominio,
  slugDoApp,
} from "@/lib/apps/aplicativos";

describe("manifests dos aplicativos (Etapa 5)", () => {
  it("app do sistema abre na área do cliente, tela cheia, identidade Vecorion", () => {
    const m = manifestSistema();
    expect(m.name).toBe("Vecorion");
    expect(m.start_url).toBe("/conta?app=sistema");
    expect(m.id).toBe("/conta?app=sistema"); // identidade nova: ícone antigo tinha escopo "/"
    expect(m.scope).toBe("/conta"); // loja nunca dentro do app do sistema
    expect(m.handle_links).toBe("not-preferred"); // sistema nunca captura link da loja
    expect(m.display).toBe("standalone");
    expect(m.icons.some((i) => i.sizes === "512x512" && i.purpose === "maskable")).toBe(true);
    expect(m.shortcuts?.map((s) => s.url)).toContain("/conta/assinaturas");
  });

  it("app da loja (modelo Loja Vecorion) usa nome e endereço da loja", () => {
    const m = manifestLoja({ slug: "vecorion", nome: "Loja Vecorion", logoUrl: null });
    expect(m.name).toBe("Loja Vecorion");
    expect(m.start_url).toBe("/lojas/vecorion?app=loja");
    expect(m.scope).toBe("/lojas/vecorion");
    expect(m.id).toBe("/lojas/vecorion?app=loja");
    expect(m.handle_links).toBe("preferred"); // link da loja abre no app da loja
    expect(m.id).not.toBe(manifestSistema().id);
    expect(m.scope).not.toBe(manifestSistema().scope);
  });

  it("app do cliente usa ícone/nome da loja ou site dele", () => {
    const m = manifestAppCliente({ slug: "minha-loja-ab12", nome: "Minha Loja", iconUrl: "https://x/logo.png" });
    expect(m.start_url).toBe("/app/minha-loja-ab12?app=cliente");
    expect(m.scope).toBe("/app/minha-loja-ab12");
    expect(m.handle_links).toBe("preferred");
    expect(m.icons[0].src).toBe("https://x/logo.png");
    expect(nomeCurtoApp("Doces da Marga Confeitaria")).toBe("Doces");
  });
});

describe("estado do aplicativo segue a assinatura (régua da Etapa 4)", () => {
  const hoje = "2026-12-23";
  it("sem assinatura = gratuito por enquanto, ativo e liberado para instalar", () => {
    expect(estadoDoApp(null, hoje)).toBe("ativo");
    expect(appLiberado(estadoDoApp(null, hoje))).toBe(true);
    expect(appLiberado("aguardando_valor")).toBe(false);
  });
  it("aguardando 1º mês, ativo, atrasado, suspenso e cancelado", () => {
    expect(estadoDoApp({ status: "aguardando_pagamento", next_charge_at: hoje }, hoje)).toBe("aguardando_pagamento");
    expect(estadoDoApp({ status: "primeiro_mes", next_charge_at: "2027-01-23" }, hoje)).toBe("ativo");
    expect(estadoDoApp({ status: "ativa", next_charge_at: "2026-12-20" }, hoje)).toBe("atrasado");
    expect(estadoDoApp({ status: "ativa", next_charge_at: "2026-12-01" }, hoje)).toBe("suspenso");
    expect(estadoDoApp({ status: "cancelada", next_charge_at: null }, hoje)).toBe("cancelado");
    expect(appLiberado("ativo")).toBe(true);
    expect(appLiberado("atrasado")).toBe(true);
    expect(appLiberado("suspenso")).toBe(false);
  });
});

describe("slug e domínio próprio", () => {
  it("slug do app a partir do nome, sem acento", () => {
    expect(slugDoApp("Doces da Marga", "a1b2c3d4e5")).toBe("doces-da-marga-a1b2c3d4");
  });
  it("normaliza domínio com https e www", () => {
    expect(normalizarDominio("https://www.MinhaLoja.com.br/")).toBe("minhaloja.com.br");
    expect(normalizarDominio("minhaloja.com.br")).toBe("minhaloja.com.br");
  });
  it("recusa domínio inválido e domínio da plataforma", () => {
    expect(normalizarDominio("sem-ponto")).toBeNull();
    expect(normalizarDominio("vecorion.netlify.app")).toBeNull();
    expect(normalizarDominio("outra.netlify.app")).toBeNull();
    expect(normalizarDominio("")).toBeNull();
    expect(normalizarDominio("-loja.com")).toBeNull();
  });
  it("instruções DNS apontam www para o sistema Vecorion", () => {
    const registros = instrucoesDns("minhaloja.com.br");
    expect(registros[0]).toMatchObject({ tipo: "CNAME", nome: "www", valor: "vecorion.netlify.app" });
  });
});
