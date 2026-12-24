import { describe, expect, it } from "vitest";
import { normalizarCaminhoSite, tipoDoArquivo, validarArquivosSite } from "./arquivos";

describe("arquivos do site na Vecorion", () => {
  it("aceita html/css/js/imagem e rejeita código de servidor", () => {
    expect(tipoDoArquivo("index.html")?.contentType).toContain("text/html");
    expect(tipoDoArquivo("img/logo.png")?.base64).toBe(true);
    expect(tipoDoArquivo("script.php")).toBeNull();
    expect(tipoDoArquivo("server.js")?.base64).toBe(false);
  });
  it("bloqueia caminho inseguro", () => {
    expect(normalizarCaminhoSite("../segredo.html")).toBeNull();
    expect(normalizarCaminhoSite("/etc/passwd")).toBeNull();
    expect(normalizarCaminhoSite("css/estilo.css")).toBe("css/estilo.css");
  });
  it("exige index.html e respeita limites", () => {
    expect(validarArquivosSite([{ path: "sobre.html", content: "<html></html>" }])).toContain("index.html");
    expect(
      validarArquivosSite([
        { path: "index.html", content: "<html></html>" },
        { path: "css/estilo.css", content: "body{}" },
      ]),
    ).toBeNull();
    expect(validarArquivosSite([{ path: "index.html", content: "x".repeat(4_000_001) }])).toContain("4 MB");
  });
});
