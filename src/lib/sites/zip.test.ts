import { describe, expect, it } from "vitest";
import { deflateRawSync } from "node:zlib";
import { extrairZipDoSite } from "./zip";

/** Monta um ZIP mínimo (entradas deflate) para testar o extrator. */
function montarZip(arquivos: { nome: string; conteudo: string }[]): Buffer {
  const locais: Buffer[] = [];
  const centrais: Buffer[] = [];
  let offset = 0;
  for (const a of arquivos) {
    const nome = Buffer.from(a.nome, "utf8");
    const dados = Buffer.from(a.conteudo, "utf8");
    const comprimido = deflateRawSync(dados);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(comprimido.length, 18);
    local.writeUInt32LE(dados.length, 22);
    local.writeUInt16LE(nome.length, 26);
    locais.push(local, nome, comprimido);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(comprimido.length, 20);
    central.writeUInt32LE(dados.length, 24);
    central.writeUInt16LE(nome.length, 28);
    central.writeUInt32LE(offset, 42);
    centrais.push(central, nome);
    offset += 30 + nome.length + comprimido.length;
  }
  const centralBuf = Buffer.concat(centrais);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(arquivos.length, 8);
  eocd.writeUInt16LE(arquivos.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locais, centralBuf, eocd]);
}

describe("ZIP do site", () => {
  it("extrai index/css, ignora README e remove pasta-raiz única", () => {
    const zip = montarZip([
      { nome: "meu-site/index.html", conteudo: "<html>oi</html>" },
      { nome: "meu-site/estilo.css", conteudo: "body{}" },
      { nome: "meu-site/README.md", conteudo: "leia" },
    ]);
    const r = extrairZipDoSite(zip);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.files.map((f) => f.path)).toEqual(["index.html", "estilo.css"]);
      expect(r.files[0].content).toContain("oi");
      expect(r.ignorados).toBe(1);
    }
  });
  it("rejeita arquivo que não é ZIP", () => {
    const r = extrairZipDoSite(Buffer.from("não é zip"));
    expect(r.ok).toBe(false);
  });
});
