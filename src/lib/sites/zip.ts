import { inflateRawSync } from "node:zlib";
import { normalizarCaminhoSite, tipoDoArquivo, type SiteFileInput } from "./arquivos";

/**
 * Descompacta o ZIP do site no servidor (sem dependência externa):
 * lê o diretório central, aceita entradas guardadas (0) ou deflate (8),
 * ignora pastas, __MACOSX, arquivos ocultos e tipos não suportados
 * (ex.: README.md) e remove a pasta-raiz única quando o index.html
 * vem dentro dela. Limites contra zip-bomb antes de inflar.
 */
export const ZIP_MAX_BYTES = 12_000_000;
const ZIP_MAX_ENTRADAS = 200;
const ZIP_MAX_DESCOMPACTADO = 12_000_000;

export type ResultadoZip =
  | { ok: true; files: SiteFileInput[]; ignorados: number }
  | { ok: false; erro: string };

export function extrairZipDoSite(zip: Buffer): ResultadoZip {
  if (zip.length === 0 || zip.length > ZIP_MAX_BYTES) {
    return { ok: false, erro: "O ZIP passou de 12 MB. Reduza as imagens e tente de novo." };
  }
  // Fim do diretório central (EOCD): assinatura PK\x05\x06, busca de trás pra frente.
  let eocd = -1;
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 22 - 65_536); i--) {
    if (zip.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) return { ok: false, erro: "Arquivo ZIP inválido ou corrompido." };
  const totalEntradas = zip.readUInt16LE(eocd + 10);
  const inicioCentral = zip.readUInt32LE(eocd + 16);
  if (totalEntradas > ZIP_MAX_ENTRADAS) return { ok: false, erro: "O ZIP tem arquivos demais." };

  interface Entrada { nome: string; metodo: number; comprimido: number; original: number; offsetLocal: number }
  const entradas: Entrada[] = [];
  let pos = inicioCentral;
  for (let n = 0; n < totalEntradas; n++) {
    if (pos + 46 > zip.length || zip.readUInt32LE(pos) !== 0x02014b50) {
      return { ok: false, erro: "Arquivo ZIP inválido ou corrompido." };
    }
    const metodo = zip.readUInt16LE(pos + 10);
    const comprimido = zip.readUInt32LE(pos + 20);
    const original = zip.readUInt32LE(pos + 24);
    const nomeLen = zip.readUInt16LE(pos + 28);
    const extraLen = zip.readUInt16LE(pos + 30);
    const comentarioLen = zip.readUInt16LE(pos + 32);
    const offsetLocal = zip.readUInt32LE(pos + 42);
    const nome = zip.subarray(pos + 46, pos + 46 + nomeLen).toString("utf8");
    entradas.push({ nome, metodo, comprimido, original, offsetLocal });
    pos += 46 + nomeLen + extraLen + comentarioLen;
  }

  const uteis = entradas.filter((e) => {
    const nome = e.nome.replace(/\\/g, "/");
    if (nome.endsWith("/")) return false;
    if (nome.startsWith("__MACOSX/") || nome.split("/").some((p) => p.startsWith("."))) return false;
    return true;
  });
  const ignorados = entradas.length - uteis.length;

  // A pasta do index.html mais raso vira a raiz do site (ex.:
  // "meu-site/index.html" ou caminho completo dentro do ZIP).
  const indices = uteis
    .map((e) => e.nome.replace(/\\/g, "/"))
    .filter((n) => n === "index.html" || n.endsWith("/index.html"))
    .sort((a, b) => a.split("/").length - b.split("/").length);
  const prefixo = indices.length > 0 && indices[0] !== "index.html"
    ? indices[0].slice(0, -"index.html".length)
    : "";

  const files: SiteFileInput[] = [];
  let ignoradosTipo = 0;
  let totalOriginal = 0;
  for (const e of uteis) {
    let caminho = e.nome.replace(/\\/g, "/");
    if (prefixo) {
      if (!caminho.startsWith(prefixo)) { ignoradosTipo++; continue; }
      caminho = caminho.slice(prefixo.length);
    }
    if (!tipoDoArquivo(caminho) || !normalizarCaminhoSite(caminho)) { ignoradosTipo++; continue; }
    if (e.original > ZIP_MAX_DESCOMPACTADO) return { ok: false, erro: `Arquivo ${caminho} grande demais dentro do ZIP.` };
    totalOriginal += e.original;
    if (totalOriginal > ZIP_MAX_DESCOMPACTADO) return { ok: false, erro: "O site descompactado passou de 12 MB. Reduza as imagens." };

    const local = e.offsetLocal;
    if (local + 30 > zip.length || zip.readUInt32LE(local) !== 0x04034b50) {
      return { ok: false, erro: "Arquivo ZIP inválido ou corrompido." };
    }
    const nomeLocalLen = zip.readUInt16LE(local + 26);
    const extraLocalLen = zip.readUInt16LE(local + 28);
    const inicioDados = local + 30 + nomeLocalLen + extraLocalLen;
    const dados = zip.subarray(inicioDados, inicioDados + e.comprimido);
    let conteudo: Buffer;
    try {
      if (e.metodo === 0) conteudo = Buffer.from(dados);
      else if (e.metodo === 8) conteudo = inflateRawSync(dados, { maxOutputLength: ZIP_MAX_DESCOMPACTADO });
      else return { ok: false, erro: "ZIP com compressão não suportada. Gere o ZIP de novo pelo celular/computador." };
    } catch {
      return { ok: false, erro: "Não foi possível descompactar o ZIP. Gere o arquivo de novo e tente outra vez." };
    }
    if (conteudo.length !== e.original) return { ok: false, erro: "Arquivo ZIP inválido ou corrompido." };
    const tipo = tipoDoArquivo(caminho)!;
    files.push({
      path: caminho,
      content: tipo.base64 ? conteudo.toString("base64") : conteudo.toString("utf8"),
    });
  }
  if (files.length === 0) return { ok: false, erro: "Nenhum arquivo de site encontrado dentro do ZIP (falta o index.html?)." };
  return { ok: true, files, ignorados: ignorados + ignoradosTipo };
}
