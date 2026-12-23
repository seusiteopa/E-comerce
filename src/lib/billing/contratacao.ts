import { PRECO_LOJA_CENTS, PRECO_SITE_CENTS, primeiroMesCents } from "@/data/servicos";

/**
 * Regras puras da contratação de serviços (Etapa 2 — 23/12/2026):
 * status do card do pedido, valores do 1º mês/pacote e estados honestos
 * da autorização do Pix Automático.
 */

export type ServicoKind = "loja" | "site" | "imagens" | "videos";

/** Assinatura mensal (loja/site) ou pacote fechado (imagens/vídeos). */
export function ehAssinatura(kind: string): boolean {
  return kind === "loja" || kind === "site";
}

/** Valor mensal normal definido; null para pacote conforme briefing. */
export function mensalCentsDe(kind: string): number | null {
  if (kind === "loja") return PRECO_LOJA_CENTS;
  if (kind === "site") return PRECO_SITE_CENTS;
  return null;
}

export interface ValorContratacao {
  tipo: "primeiro_mes" | "pacote";
  amountCents: number;
  descricao: string;
}

/**
 * Quanto o cliente paga para começar:
 * - assinatura: 1º mês com 90% OFF;
 * - imagens/vídeos: valor do pacote fechado no orçamento (admin define);
 *   sem orçamento, retorna null (nada é cobrado).
 */
export function valorParaComecar(kind: string, packageAmountCents: number | null | undefined): ValorContratacao | null {
  const mensal = mensalCentsDe(kind);
  if (mensal !== null) {
    return {
      tipo: "primeiro_mes",
      amountCents: primeiroMesCents(mensal),
      descricao: kind === "loja" ? "Loja virtual Vecorion — 1º mês (90% OFF)" : "Site personalizado Vecorion — 1º mês (90% OFF)",
    };
  }
  if (packageAmountCents && packageAmountCents > 0) {
    return {
      tipo: "pacote",
      amountCents: packageAmountCents,
      descricao: kind === "videos" ? "Pacote de vídeos Vecorion" : "Pacote de imagens Vecorion",
    };
  }
  return null;
}

/** Etapas do card do pedido (mesmos valores de service_projects.status). */
export const ETAPAS_PEDIDO = [
  { status: "briefing", label: "Em análise" },
  { status: "producao", label: "Em produção" },
  { status: "aprovacao", label: "Pronto para conferir" },
  { status: "publicado", label: "Pronto / publicado" },
] as const;

export function etapaLabel(status: string): string {
  if (status === "encerrado") return "Encerrado";
  return ETAPAS_PEDIDO.find((e) => e.status === status)?.label ?? status;
}

/** Índice da etapa atual no passo a passo do card (-1 = encerrado). */
export function etapaIndice(status: string): number {
  return ETAPAS_PEDIDO.findIndex((e) => e.status === status);
}

export const ASSINATURA_STATUS_LABEL: Record<string, string> = {
  aguardando_pagamento: "Aguardando pagamento do 1º mês",
  primeiro_mes: "1º mês com 90% OFF ativo",
  ativa: "Ativa",
  atrasada: "Atrasada",
  suspensa: "Suspensa",
  cancelada: "Cancelada",
};

export const PAGAMENTO_STATUS_LABEL: Record<string, string> = {
  pendente: "Aguardando pagamento",
  pago: "Pago",
  recusado: "Recusado",
  cancelado: "Cancelado",
  expirado: "Expirado",
};

/**
 * Estados da autorização do Pix Automático. O Mercado Pago não expõe hoje
 * uma API documentada de Pix Automático para a conta da plataforma, então
 * a autorização nasce "pendente de configuração" e só vira "autorizado"
 * quando a integração/provedor confirmar — nunca fingir que está ativa.
 */
export const PIX_AUTOMATICO_LABEL: Record<string, string> = {
  pendente_configuracao: "Autorização registrada — ativação do Pix Automático pendente",
  aguardando_autorizacao: "Aguardando você autorizar no app do seu banco",
  autorizado: "Pix Automático autorizado",
  recusado: "Autorização recusada",
  cancelado: "Pix Automático cancelado",
  nao_aplicavel: "Sem recorrência (pacote fechado)",
};

export function pixAutomaticoPendente(status: string | null | undefined): boolean {
  return status === "pendente_configuracao" || status === "aguardando_autorizacao";
}

/** Fim do período pago: um mês depois do pagamento (data AAAA-MM-DD). */
export function fimDoPeriodo(pagoEmIso: string): string {
  const d = new Date(pagoEmIso);
  const alvo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
  const ultimoDia = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  const dia = Math.min(d.getUTCDate(), ultimoDia);
  return new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth(), dia)).toISOString().slice(0, 10);
}
