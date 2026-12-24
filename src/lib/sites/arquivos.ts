/**
 * Hospedagem de site dentro da Vecorion (sem Git, sem deploy): regras dos
 * arquivos que admin/agência autorizada sobe pelo painel. Só arquivos
 * estáticos — nenhum código de servidor é executado.
 */

export const SITE_FILES_MAX = 50;
export const SITE_FILE_MAX_BYTES = 4_000_000;
export const SITE_TOTAL_MAX_BYTES = 10_000_000;

const TIPOS: Record<string, { contentType: string; base64: boolean }> = {
  html: { contentType: "text/html; charset=utf-8", base64: false },
  htm: { contentType: "text/html; charset=utf-8", base64: false },
  css: { contentType: "text/css; charset=utf-8", base64: false },
  js: { contentType: "text/javascript; charset=utf-8", base64: false },
  mjs: { contentType: "text/javascript; charset=utf-8", base64: false },
  json: { contentType: "application/json; charset=utf-8", base64: false },
  txt: { contentType: "text/plain; charset=utf-8", base64: false },
  svg: { contentType: "image/svg+xml", base64: false },
  png: { contentType: "image/png", base64: true },
  jpg: { contentType: "image/jpeg", base64: true },
  jpeg: { contentType: "image/jpeg", base64: true },
  gif: { contentType: "image/gif", base64: true },
  webp: { contentType: "image/webp", base64: true },
  ico: { contentType: "image/x-icon", base64: true },
  woff: { contentType: "font/woff", base64: true },
  woff2: { contentType: "font/woff2", base64: true },
  mp4: { contentType: "video/mp4", base64: true },
  webm: { contentType: "video/webm", base64: true },
};

export function tipoDoArquivo(path: string): { contentType: string; base64: boolean } | null {
  const ext = path.toLowerCase().split(".").pop() ?? "";
  return TIPOS[ext] ?? null;
}

/** Normaliza o caminho relativo do arquivo; null se inseguro/inválido. */
export function normalizarCaminhoSite(raw: string): string | null {
  const path = raw.replace(/\\/g, "/").replace(/^\/+/, "").trim();
  if (!path || path.length > 200) return null;
  const partes = path.split("/");
  if (partes.some((p) => !p || p === "." || p === "..")) return null;
  if (!/^[A-Za-z0-9._\-/]+$/.test(path)) return null;
  if (!tipoDoArquivo(path)) return null;
  return path;
}

/**
 * Conteúdo grande (ex.: mp4 em base64, ~3 MB de texto) numa linha só vira
 * payload gigante pro PostgREST/Supabase e o salvamento falha. Acima do
 * limite, o conteúdo é guardado em pedaços: path#001, path#002, ...
 * e remontado na hora de servir. Arquivo pequeno continua linha única.
 */
export const SITE_CONTENT_CHUNK_CHARS = 400_000;

export function dividirConteudoSite(path: string, content: string): { path: string; content: string }[] {
  if (content.length <= SITE_CONTENT_CHUNK_CHARS) return [{ path, content }];
  const partes: { path: string; content: string }[] = [];
  for (let i = 0; i < content.length; i += SITE_CONTENT_CHUNK_CHARS) {
    partes.push({
      path: `${path}#${String(partes.length + 1).padStart(3, "0")}`,
      content: content.slice(i, i + SITE_CONTENT_CHUNK_CHARS),
    });
  }
  return partes;
}

export interface SiteFileInput {
  path: string;
  /** texto puro ou base64, conforme o tipo */
  content: string;
}

/** Valida o conjunto; devolve erro em português ou null. Exige index.html. */
export function validarArquivosSite(files: SiteFileInput[]): string | null {
  if (files.length === 0) return "Selecione ao menos o index.html do site.";
  if (files.length > SITE_FILES_MAX) return `No máximo ${SITE_FILES_MAX} arquivos por site.`;
  const vistos = new Set<string>();
  let total = 0;
  for (const f of files) {
    const path = normalizarCaminhoSite(f.path);
    if (!path) return `Arquivo não aceito: ${f.path}. Use HTML, CSS, JS, imagens ou fontes, sem pastas com ..`;
    if (vistos.has(path)) return `Arquivo repetido: ${path}.`;
    vistos.add(path);
    const tipo = tipoDoArquivo(path)!;
    const bytes = tipo.base64
      ? Math.floor((f.content.length * 3) / 4)
      : new TextEncoder().encode(f.content).length;
    if (bytes === 0) return `Arquivo vazio: ${path}.`;
    if (bytes > SITE_FILE_MAX_BYTES) return `Arquivo ${path} passou de 4 MB.`;
    total += bytes;
  }
  if (total > SITE_TOTAL_MAX_BYTES) return "O site todo passou de 10 MB. Reduza as imagens.";
  if (!vistos.has("index.html")) return "Falta o index.html (página principal do site).";
  return null;
}

/**
 * O site é servido em /sites/<slug> (sem barra final), então um
 * src="assets/foto.jpg" do index.html resolveria para /sites/assets/foto.jpg
 * (sem o slug) e quebraria. Reescreve as URLs relativas do HTML para
 * absolutas dentro de /sites/<slug>/, sem tocar em âncora (#secao),
 * URL absoluta, protocolo (https:, tel:, mailto:, data:) nem caminho /...
 * (Um <base href> resolveria os assets mas quebraria as âncoras do menu.)
 * basePath termina com "/": "/sites/<slug>/" no index, ou com a pasta da
 * página nas subpáginas ("/sites/<slug>/pagina/").
 */
export function reescreverRelativosSite(html: string, basePath: string): string {
  const resolver = (url: string): string => {
    const u = url.trim();
    if (!u || u.startsWith("#") || u.startsWith("/") || /^[a-z][a-z0-9+.-]*:/i.test(u)) return url;
    try {
      const abs = new URL(u, `https://vecorion.invalid${basePath}`);
      return `${abs.pathname}${abs.search}${abs.hash}`;
    } catch {
      return url;
    }
  };
  let out = html.replace(
    /\b(src|href|poster|action|data-src|background)(\s*=\s*)("([^"]*)"|'([^']*)'|([^\s>]+))/gi,
    (m, attr: string, eq: string, _q: string, dq?: string, sq?: string, bare?: string) => {
      const valor = dq ?? sq ?? bare ?? "";
      const novo = resolver(valor);
      if (novo === valor) return m;
      const aspas = dq !== undefined ? '"' : sq !== undefined ? "'" : "";
      return `${attr}${eq}${aspas}${novo}${aspas}`;
    },
  );
  // srcset="foto.jpg 1x, foto2.jpg 2x" (data: fica intacto)
  out = out.replace(/\bsrcset(\s*=\s*)("([^"]*)"|'([^']*)')/gi, (m, eq: string, _q: string, dq?: string, sq?: string) => {
    const valor = dq ?? sq ?? "";
    if (/data:/i.test(valor)) return m;
    const novo = valor
      .split(",")
      .map((c) => {
        const partes = c.trim().split(/\s+/);
        if (!partes[0]) return c;
        partes[0] = resolver(partes[0]);
        return partes.join(" ");
      })
      .join(", ");
    const aspas = dq !== undefined ? '"' : "'";
    return `srcset${eq}${aspas}${novo}${aspas}`;
  });
  // url(...) dentro de style="..." e de <style>...</style>
  const reescreverUrl = (css: string) =>
    css.replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\)/gi, (m, dq?: string, sq?: string, bare?: string) => {
      const valor = (dq ?? sq ?? bare ?? "").trim();
      const novo = resolver(valor);
      return novo === valor ? m : `url("${novo}")`;
    });
  out = out.replace(/\bstyle(\s*=\s*)("([^"]*)"|'([^']*)')/gi, (m, eq: string, _q: string, dq?: string, sq?: string) => {
    const valor = dq ?? sq ?? "";
    const aspas = dq !== undefined ? '"' : "'";
    return `style${eq}${aspas}${reescreverUrl(valor)}${aspas}`;
  });
  out = out.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (_m, abre: string, css: string, fecha: string) =>
    `${abre}${reescreverUrl(css)}${fecha}`,
  );
  // og:image / twitter:image relativos
  out = out.replace(/<meta\b[^>]*>/gi, (tag) => {
    if (!/(?:property|name)\s*=\s*["'](?:og:image(?::url)?|twitter:image)["']/i.test(tag)) return tag;
    return tag.replace(/\bcontent(\s*=\s*)("([^"]*)"|'([^']*)')/i, (m, eq: string, _q: string, dq?: string, sq?: string) => {
      const valor = dq ?? sq ?? "";
      const aspas = dq !== undefined ? '"' : "'";
      return `content${eq}${aspas}${resolver(valor)}${aspas}`;
    });
  });
  return out;
}
