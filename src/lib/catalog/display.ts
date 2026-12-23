import type { Product } from "@/types";

/**
 * Regras de exibição do catálogo (Etapa 1 — 23/12/2026): selos de frete/prazo,
 * botão direto quando não há escolha real e limpeza da descrição exibida.
 * Funções puras para poder testar sem banco.
 */

/** Produto físico com frete grátis embutido no preço (eletrônicos da Vecorion). */
export function hasFreeShipping(product: Pick<Product, "type" | "freeShipping" | "categorySlug">): boolean {
  if (product.type !== "fisico") return false;
  if (typeof product.freeShipping === "boolean") return product.freeShipping;
  // Antes da migration 037 (coluna free_shipping), os eletrônicos já eram
  // vendidos com frete embutido — a categoria identifica esses produtos.
  return product.categorySlug === "eletronicos";
}

/** Prazo internacional dos eletrônicos: só faz sentido com frete embutido. */
export function deliveryEstimateLabel(product: Pick<Product, "type" | "freeShipping" | "categorySlug">): string | null {
  return hasFreeShipping(product) ? "Prazo de 4 a 7 semanas" : null;
}

/**
 * Há escolha real para o cliente? Uma única variação "padrão" (só estoque,
 * sem atributos) NÃO é escolha: o botão é Comprar direto. Variações com
 * atributos diferentes (ex.: tamanho da fita LED) ou grupos de opções
 * exigem passar pela página do produto.
 */
export function needsOptionChoice(product: Pick<Product, "variations" | "hasOptions">): boolean {
  if (product.hasOptions) return true;
  const variations = product.variations ?? [];
  if (variations.length <= 1) return false;
  const signatures = new Set(variations.map((v) => JSON.stringify(v.attributes ?? {})));
  return signatures.size > 1;
}

/** A variação única (estoque) que acompanha a compra direta, se houver. */
export function singleVariation(product: Pick<Product, "variations">) {
  return product.variations?.length === 1 ? product.variations[0] : undefined;
}

const POLICY_MARKERS = [
  /^pol[ií]tica\b/i,
  /^troca(s)?\s+e\s+devolu/i,
  /^devolu[çc][ãa]o\b/i,
  /^arrependimento\b/i,
  /^garantia\s+e\s+(troca|devolu)/i,
  /^prazo\s+de\s+entrega\s*:/i,
  /^frete\s+e\s+prazo\b/i,
];

/**
 * Limpa a descrição para exibição na página do produto:
 * - tira a linha de preço repetido ("Preço: R$ 27,90") — o preço válido é o do cadastro;
 * - corta o bloco de política enterrado no fim (a página mostra a política em seção própria);
 * - em produto digital, tira linhas de envio físico ("Envio para todo o Brasil").
 * Não altera o texto guardado no banco, só o que é exibido.
 */
export function cleanProductDescription(description: string, type: Product["type"]): string {
  const lines = (description ?? "").split(/\r?\n/);
  const kept: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    // Bloco de política no fim da descrição: corta daqui em diante.
    if (kept.some((l) => l.trim().length > 0) && POLICY_MARKERS.some((re) => re.test(line))) break;
    if (/^pre[çc]o\s*:\s*r\$/i.test(line)) continue;
    if (type === "digital" && /envio para todo o brasil/i.test(line)) continue;
    kept.push(rawLine);
  }

  return kept.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** Seções da vitrine: físicos e digitais separados, mantendo a ordem definida no admin. */
export function splitByKind<T extends Pick<Product, "type">>(products: T[]): { physical: T[]; digital: T[] } {
  return {
    physical: products.filter((p) => p.type === "fisico"),
    digital: products.filter((p) => p.type === "digital"),
  };
}
