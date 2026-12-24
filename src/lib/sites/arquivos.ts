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
