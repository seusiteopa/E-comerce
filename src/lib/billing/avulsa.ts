/** Valor digitado em reais ("90", "90,50", "1.500,00", "R$ 90") para centavos. Null se inválido ou fora dos limites. */
export function parseReaisToCents(input: string): number | null {
  const clean = input.replace(/[^\d.,]/g, "").trim();
  if (!clean) return null;
  const normalized = clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const cents = Math.round(Number(normalized) * 100);
  if (!Number.isFinite(cents) || cents < 100 || cents > 5_000_000) return null;
  return cents;
}

/** Data de vencimento (AAAA-MM-DD) daqui a N dias, a partir de uma data de referência. */
export function dueDateFromDays(days: number, from: Date = new Date()): string {
  return new Date(from.getTime() + days * 86_400_000).toISOString().slice(0, 10);
}

export const INVOICE_KIND_LABEL: Record<string, string> = {
  mensalidade: "Mensalidade",
  destaque: "Destaque na vitrine",
  implantacao: "Criação assistida da loja",
  cobranca: "Cobrança",
};

/** Texto que identifica a cobrança para a pessoa que vai pagar. */
export function invoiceTitle(invoice: { kind: string; description?: string | null }): string {
  if (invoice.kind === "cobranca" && invoice.description) return invoice.description;
  return INVOICE_KIND_LABEL[invoice.kind] ?? "Cobrança";
}
