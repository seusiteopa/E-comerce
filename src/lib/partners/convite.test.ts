import { describe, expect, it } from "vitest";
import { conviteExpirado, gerarTokenConvite, hashTokenConvite, normalizarEmail } from "./convite";

describe("convite de cliente", () => {
  it("normaliza e-mail", () => {
    expect(normalizarEmail("  Cliente@Exemplo.COM ")).toBe("cliente@exemplo.com");
  });
  it("token é longo, único e o hash não revela o token", () => {
    const a = gerarTokenConvite();
    const b = gerarTokenConvite();
    expect(a.length).toBeGreaterThanOrEqual(40);
    expect(a).not.toBe(b);
    expect(hashTokenConvite(a)).toHaveLength(64);
    expect(hashTokenConvite(a)).not.toContain(a);
    expect(hashTokenConvite(a)).toBe(hashTokenConvite(a));
  });
  it("detecta convite expirado", () => {
    const agora = new Date("2026-12-23T12:00:00Z");
    expect(conviteExpirado("2026-12-23T11:59:00Z", agora)).toBe(true);
    expect(conviteExpirado("2027-01-06T12:00:00Z", agora)).toBe(false);
    expect(conviteExpirado("lixo", agora)).toBe(true);
  });
});
