import { describe, expect, it } from "vitest";
import { dividirConteudoSite, normalizarCaminhoSite, SITE_CONTENT_CHUNK_CHARS, tipoDoArquivo, validarArquivosSite } from "./arquivos";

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
  it("quebra binário grande em pedaços remontáveis", () => {
    expect(dividirConteudoSite("a.mp4", "abc")).toEqual([{ path: "a.mp4", content: "abc" }]);
    const grande = "x".repeat(SITE_CONTENT_CHUNK_CHARS * 2 + 10);
    const partes = dividirConteudoSite("assets/video.mp4", grande);
    expect(partes.map((p) => p.path)).toEqual([
      "assets/video.mp4#001",
      "assets/video.mp4#002",
      "assets/video.mp4#003",
    ]);
    expect(partes.map((p) => p.content).join("")).toBe(grande);
  });
});
