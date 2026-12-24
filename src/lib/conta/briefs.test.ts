import { describe, expect, it } from "vitest";
import { mesclarBriefsSemDuplicar, vincularBriefsSemContaPorEmail } from "./briefs";

describe("mesclarBriefsSemDuplicar", () => {
  it("não duplica o site que já é do admin ao juntar todos os sites", () => {
    const meus = [{ id: "jardinagem" }, { id: "outro" }];
    const todos = [{ id: "jardinagem" }, { id: "cliente" }];
    expect(mesclarBriefsSemDuplicar(meus, todos).map((b) => b.id)).toEqual(["jardinagem", "outro", "cliente"]);
  });
});

describe("vincularBriefsSemContaPorEmail", () => {
  it("vincula só pedidos sem dono com o e-mail exato da conta", async () => {
    const chamadas: string[] = [];
    const service = {
      from: () => ({
        update: (patch: unknown) => {
          chamadas.push(`update ${JSON.stringify(patch)}`);
          return {
            is: (col: string, val: unknown) => {
              chamadas.push(`is ${col} ${String(val)}`);
              return {
                ilike: (col2: string, padrao: string) => {
                  chamadas.push(`ilike ${col2} ${padrao}`);
                  return { select: async () => ({ data: [{ id: "1" }], error: null }) };
                },
              };
            },
          };
        },
      }),
    };
    await expect(vincularBriefsSemContaPorEmail(service, "user-1", " Cliente@Exemplo.com ")).resolves.toBe(1);
    expect(chamadas).toEqual(['update {"user_id":"user-1"}', "is user_id null", "ilike email cliente@exemplo.com"]);
  });

  it("sem e-mail não mexe em nada", async () => {
    await expect(vincularBriefsSemContaPorEmail(null, "user-1", null)).resolves.toBe(0);
  });
});
