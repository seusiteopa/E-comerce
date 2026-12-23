import { describe, expect, it } from "vitest";
import { authHref, safeInternalPath } from "./redirect";

describe("safeInternalPath", () => {
  it("aceita caminho interno com query", () => {
    expect(safeInternalPath("/pedido/site")).toBe("/pedido/site");
    expect(safeInternalPath("/lojas/vecorion/checkout")).toBe("/lojas/vecorion/checkout");
  });
  it("recusa destino externo", () => {
    expect(safeInternalPath("//outro-site.com")).toBe("/conta");
    expect(safeInternalPath("https://outro-site.com")).toBe("/conta");
    expect(safeInternalPath(null)).toBe("/conta");
  });
});

describe("authHref", () => {
  it("leva a origem codificada", () => {
    expect(authHref("/cadastro", "/pedido/site")).toBe("/cadastro?redirecionar=%2Fpedido%2Fsite");
    expect(authHref("/login")).toBe("/login");
  });
});
