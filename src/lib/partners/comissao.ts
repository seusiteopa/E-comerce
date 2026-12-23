/**
 * Comissão recorrente da agência (Etapa 6 — 23/12/2026).
 * Percentual CONFIGURÁVEL no painel: valor próprio da agência quando
 * definido, senão o percentual geral. Vazio nos dois = sem cálculo
 * ("a definir") — nunca inventar percentual. Sem pagamento automático:
 * o sistema só registra o extrato para a plataforma pagar por fora.
 */

export type ComissaoSourceKind =
  | "assinatura"
  | "pacote"
  | "play_store"
  | "venda_loja"
  | "cobranca_loja";

export const COMISSAO_SOURCE_LABEL: Record<ComissaoSourceKind, string> = {
  assinatura: "Assinatura",
  pacote: "Pacote de imagens/vídeos",
  play_store: "Taxa Play Store",
  venda_loja: "Venda na loja do cliente",
  cobranca_loja: "Cobrança da loja",
};

export type ComissaoStatus = "pendente" | "pago" | "cancelado";

export const COMISSAO_STATUS_LABEL: Record<ComissaoStatus, string> = {
  pendente: "Pendente",
  pago: "Pago",
  cancelado: "Cancelado",
};

/** Percentual válido: 0 a 100, até 2 casas. Null = não definido. */
export function percentualValido(valor: unknown): number | null {
  if (valor === null || valor === undefined || valor === "") return null;
  const n = typeof valor === "string" ? Number(valor.replace(",", ".")) : Number(valor);
  if (!Number.isFinite(n) || n < 0 || n > 100) return null;
  return Math.round(n * 100) / 100;
}

/** Percentual que vale para a agência: o dela, senão o geral, senão null. */
export function percentualDaAgencia(
  percentualAgencia: unknown,
  percentualGeral: unknown,
): number | null {
  return percentualValido(percentualAgencia) ?? percentualValido(percentualGeral);
}

/** Comissão em centavos sobre a base, arredondada ao centavo. */
export function comissaoCents(baseCents: number, percentual: number): number {
  if (baseCents <= 0 || percentual <= 0) return 0;
  return Math.round((baseCents * percentual) / 100);
}

export interface ComissaoFonte {
  sourceKind: ComissaoSourceKind;
  sourceId: string;
  description: string;
  baseAmountCents: number;
  /** Quando o pagamento/venda aconteceu (ISO). */
  referenceAt: string;
}

export interface ComissaoLancamento extends ComissaoFonte {
  commissionPercent: number;
  commissionCents: number;
}

/**
 * Monta os lançamentos a partir das fontes pagas, só dentro da janela em
 * que o cliente estava na carteira (da distribuição até a revogação, se
 * houver) e só com percentual definido. Fora disso, nada é calculado.
 */
export function montarLancamentos(
  fontes: ComissaoFonte[],
  percentual: number | null,
  janela: { desde: string; ate?: string | null },
): ComissaoLancamento[] {
  if (percentual === null) return [];
  const desde = new Date(janela.desde).getTime();
  const ate = janela.ate ? new Date(janela.ate).getTime() : null;
  return fontes
    .filter((f) => f.baseAmountCents > 0)
    .filter((f) => {
      const t = new Date(f.referenceAt).getTime();
      return Number.isFinite(t) && t >= desde && (ate === null || t <= ate);
    })
    .map((f) => ({
      ...f,
      commissionPercent: percentual,
      commissionCents: comissaoCents(f.baseAmountCents, percentual),
    }));
}

export interface ComissaoResumo {
  pendenteCents: number;
  pagoCents: number;
  canceladoCents: number;
  totalCents: number;
  quantidade: number;
}

/** Totais do extrato por status (cancelado não entra no total a pagar). */
export function resumirExtrato(
  lancamentos: { status: string; commission_cents: number }[],
): ComissaoResumo {
  const resumo: ComissaoResumo = {
    pendenteCents: 0,
    pagoCents: 0,
    canceladoCents: 0,
    totalCents: 0,
    quantidade: lancamentos.length,
  };
  for (const l of lancamentos) {
    if (l.status === "pendente") resumo.pendenteCents += l.commission_cents;
    else if (l.status === "pago") resumo.pagoCents += l.commission_cents;
    else if (l.status === "cancelado") resumo.canceladoCents += l.commission_cents;
  }
  resumo.totalCents = resumo.pendenteCents + resumo.pagoCents;
  return resumo;
}

/** Período do lançamento para o extrato: "dez/2026". */
export function periodoLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d
    .toLocaleDateString("pt-BR", { month: "short", year: "numeric", timeZone: "America/Sao_Paulo" })
    .replace(".", "");
}
