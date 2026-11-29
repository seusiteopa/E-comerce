import { describe, expect, it } from "vitest";
import { diffNovidades, type Novidades } from "./alertas";

const base: Novidades = {
  novos: 1,
  brief: { id: "b1", at: "2026-11-24T10:00:00Z", text: "Site personalizado de Ana" },
  store: { slug: "loja-a", at: "2026-11-24T09:00:00Z", text: "Loja nova: A" },
};

describe("diffNovidades", () => {
  it("na primeira leitura não avisa nada", () => {
    expect(diffNovidades(null, base)).toEqual([]);
  });
  it("sem mudança, sem aviso", () => {
    expect(diffNovidades(base, base)).toEqual([]);
  });
  it("avisa pedido novo e loja nova", () => {
    const next: Novidades = {
      novos: 2,
      brief: { id: "b2", at: "2026-11-24T11:00:00Z", text: "Vídeos de Bia" },
      store: { slug: "loja-b", at: "2026-11-24T11:05:00Z", text: "Loja nova: B" },
    };
    const alerts = diffNovidades(base, next);
    expect(alerts.map((a) => a.href)).toEqual(["/plataforma/briefings/b2", "/plataforma/lojas/loja-b"]);
  });
  it("o primeiro pedido de todos também avisa", () => {
    expect(diffNovidades({ novos: 0, brief: null, store: null }, base)).toHaveLength(2);
  });
});
