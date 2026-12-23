import { describe, expect, it } from "vitest";
import { isStoreAuthorized } from "./authorization";

describe("isStoreAuthorized", () => {
  it("libera a loja em teste, ativa, pendente ou sem assinatura (a autorização por cartão não existe mais)", () => {
    expect(isStoreAuthorized({ subscription_status: "em_teste" })).toBe(true);
    expect(isStoreAuthorized({ subscription_status: "ativa" })).toBe(true);
    expect(isStoreAuthorized({ subscription_status: "pendente" })).toBe(true);
    expect(isStoreAuthorized({ subscription_status: "sem_assinatura" })).toBe(true);
  });

  it("bloqueia loja inadimplente, pausada, cancelada, sem registro ou sem status", () => {
    expect(isStoreAuthorized({ subscription_status: "inadimplente" })).toBe(false);
    expect(isStoreAuthorized({ subscription_status: "pausada" })).toBe(false);
    expect(isStoreAuthorized({ subscription_status: "cancelada" })).toBe(false);
    expect(isStoreAuthorized({ subscription_status: null })).toBe(false);
    expect(isStoreAuthorized(null)).toBe(false);
  });

  it("libera loja marcada pelo dono da plataforma, mesmo cancelada", () => {
    expect(isStoreAuthorized({ subscription_status: "cancelada", painel_liberado: true })).toBe(true);
  });
});
