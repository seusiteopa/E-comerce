import { describe, expect, it } from "vitest";
import { paymentConnectionState } from "./connection-status";

describe("paymentConnectionState", () => {
  it("loja da plataforma com token principal está conectada, mesmo sem linha OAuth", () => {
    const state = paymentConnectionState({
      isPlatformOwned: true,
      platformTokenConfigured: true,
      connectionStatus: null,
    });
    expect(state.connected).toBe(true);
    expect(state.source).toBe("conta-principal");
  });

  it("loja da plataforma sem token mostra o passo exato", () => {
    const state = paymentConnectionState({ isPlatformOwned: true, platformTokenConfigured: false });
    expect(state.connected).toBe(false);
    expect(state.nextStep).toContain("MERCADOPAGO_ACCESS_TOKEN");
  });

  it("loja de cliente conectada via OAuth", () => {
    const state = paymentConnectionState({
      isPlatformOwned: false,
      platformTokenConfigured: true,
      connectionStatus: "conectado",
      hasStoredToken: true,
    });
    expect(state.connected).toBe(true);
    expect(state.source).toBe("conta-da-loja");
  });

  it("loja de cliente sem conexão mostra onde conectar", () => {
    const state = paymentConnectionState({
      isPlatformOwned: false,
      platformTokenConfigured: true,
      connectionStatus: null,
    });
    expect(state.connected).toBe(false);
    expect(state.nextStep).toContain("Admin → Pagamentos");
  });
});
