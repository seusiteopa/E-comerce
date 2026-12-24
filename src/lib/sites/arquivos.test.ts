import { describe, expect, it } from "vitest";
import { dividirConteudoSite, normalizarCaminhoSite, reescreverRelativosSite, SITE_CONTENT_CHUNK_CHARS, tipoDoArquivo, validarArquivosSite } from "./arquivos";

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
  it("reescreve assets relativos com o slug, sem quebrar âncora nem externo", () => {
    const html = `<link rel="icon" href="assets/favicon.png"><a href="#servicos">S</a><a href="https://wa.me/5519">W</a><a href="tel:+5519">T</a><video poster="assets/capa.jpg" src="assets/video.mp4"></video><img src="./assets/foto.jpg" srcset="assets/a.jpg 1x, assets/b.jpg 2x"><div style="background:url('assets/fundo.jpg')"></div><style>.x{background:url(assets/bg.png)}</style><meta property="og:image" content="assets/og.jpg"><img src="/brand/logo.png"><img src="data:image/png;base64,AAA">`;
    const out = reescreverRelativosSite(html, "/sites/fabricio-jardinagem/");
    expect(out).toContain('href="/sites/fabricio-jardinagem/assets/favicon.png"');
    expect(out).toContain('href="#servicos"');
    expect(out).toContain('href="https://wa.me/5519"');
    expect(out).toContain('href="tel:+5519"');
    expect(out).toContain('poster="/sites/fabricio-jardinagem/assets/capa.jpg"');
    expect(out).toContain('src="/sites/fabricio-jardinagem/assets/video.mp4"');
    expect(out).toContain('src="/sites/fabricio-jardinagem/assets/foto.jpg"');
    expect(out).toContain('srcset="/sites/fabricio-jardinagem/assets/a.jpg 1x, /sites/fabricio-jardinagem/assets/b.jpg 2x"');
    expect(out).toContain('url("/sites/fabricio-jardinagem/assets/fundo.jpg")');
    expect(out).toContain('url("/sites/fabricio-jardinagem/assets/bg.png")');
    expect(out).toContain('content="/sites/fabricio-jardinagem/assets/og.jpg"');
    expect(out).toContain('src="/brand/logo.png"');
    expect(out).toContain('src="data:image/png;base64,AAA"');
    expect(out).not.toContain('"/sites/assets/');
  });
  it("subpágina resolve ../ a partir da pasta dela", () => {
    expect(reescreverRelativosSite('<img src="../assets/f.jpg"><a href="outra.html">o</a>', "/sites/loja/pagina/"))
      .toBe('<img src="/sites/loja/assets/f.jpg"><a href="/sites/loja/pagina/outra.html">o</a>');
  });
});
