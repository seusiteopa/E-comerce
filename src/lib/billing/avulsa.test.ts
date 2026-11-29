import { describe, expect, it } from "vitest";
import { dueDateFromDays, invoiceTitle, parseReaisToCents } from "./avulsa";

describe("parseReaisToCents", () => {
  it("entende os formatos comuns", () => {
    expect(parseReaisToCents("90")).toBe(9000);
    expect(parseReaisToCents("90,50")).toBe(9050);
    expect(parseReaisToCents("1.500,00")).toBe(150000);
    expect(parseReaisToCents("R$ 120,5")).toBe(12050);
    expect(parseReaisToCents("49.90")).toBe(4990);
  });
  it("recusa vazio, texto, valor baixo demais e alto demais", () => {
    expect(parseReaisToCents("")).toBeNull();
    expect(parseReaisToCents("abc")).toBeNull();
    expect(parseReaisToCents("0,50")).toBeNull();
    expect(parseReaisToCents("100000")).toBeNull();
  });
});

describe("dueDateFromDays", () => {
  it("soma os dias", () => {
    expect(dueDateFromDays(5, new Date("2026-11-24T12:00:00Z"))).toBe("2026-11-29");
  });
});

describe("invoiceTitle", () => {
  it("usa a descrição da cobrança avulsa", () => {
    expect(invoiceTitle({ kind: "cobranca", description: "Uso da plataforma — dezembro" })).toBe("Uso da plataforma — dezembro");
    expect(invoiceTitle({ kind: "mensalidade" })).toBe("Mensalidade");
    expect(invoiceTitle({ kind: "implantacao" })).toBe("Criação assistida da loja");
  });
});
