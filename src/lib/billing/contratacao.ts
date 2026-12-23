import { GESTAO_PERCENTUAL, PRECO_LOJA_CENTS, PRECO_REDES_CENTS, PRECO_SITE_CENTS, primeiroMesCents } from "@/data/servicos";

/**
 * Regras puras da contratação de serviços (Etapa 2 — 23/12/2026):
 * status do card do pedido, valores do 1º mês/pacote e estados honestos
 * da autorização do Pix Automático.
 */

export type ServicoKind =
  | "loja" | "site" | "imagens" | "videos"
  | "redes-sociais" | "gestao-anuncios" | "robo" | "curso" | "app";

/** Assinatura mensal ou pacote fechado (imagens/vídeos). Robô/curso só cobram com preço configurado no painel. */
export function ehAssinatura(kind: string): boolean {
  return ["loja", "site", "redes-sociais", "gestao-anuncios", "robo", "curso", "app"].includes(kind);
}

/** Converte texto de valor em reais ("600", "1.500,00", "R$ 97") para centavos; null se inválido. */
export function parseValorReais(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const clean = raw.replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  const valor = Number(clean);
  if (!Number.isFinite(valor) || valor <= 0) return null;
  return Math.round(valor * 100);
}

/** Taxa de gestão de anúncios: 20% do investimento mensal em mídia. */
export function taxaGestaoCents(investimentoCents: number): number {
  return Math.round(investimentoCents * GESTAO_PERCENTUAL);
}

/** Investimento mensal informado no briefing de gestão de anúncios. */
export function investimentoDoBriefing(data: Record<string, unknown> | null | undefined): number | null {
  return parseValorReais(typeof data?.investimento_mensal === "string" ? data.investimento_mensal : null);
}

export interface MensalOpts {
  /** Investimento mensal em mídia (gestão de anúncios), em centavos. */
  investimentoCents?: number | null;
  /** Preço configurado no painel (robô/curso), em centavos; vazio = não cobra. */
  configuradoCents?: number | null;
}

/**
 * Valor mensal normal da assinatura; null quando ainda não há o que cobrar
 * (pacote conforme briefing, gestão sem investimento, robô/curso sem preço
 * configurado — "valor a definir", nunca inventar).
 */
export function mensalCentsDe(kind: string, opts: MensalOpts = {}): number | null {
  if (kind === "loja") return PRECO_LOJA_CENTS;
  if (kind === "site") return PRECO_SITE_CENTS;
  if (kind === "redes-sociais") return PRECO_REDES_CENTS;
  if (kind === "gestao-anuncios") {
    return opts.investimentoCents && opts.investimentoCents > 0 ? taxaGestaoCents(opts.investimentoCents) : null;
  }
  if (kind === "robo" || kind === "curso" || kind === "app") {
    return opts.configuradoCents && opts.configuradoCents > 0 ? opts.configuradoCents : null;
  }
  return null;
}

const DESCRICAO_PRIMEIRO_MES: Record<string, string> = {
  loja: "Loja virtual Vecorion — 1º mês (90% OFF)",
  site: "Site personalizado Vecorion — 1º mês (90% OFF)",
  "redes-sociais": "Redes sociais Vecorion — 1º mês (90% OFF)",
  "gestao-anuncios": "Gestão de anúncios Vecorion — taxa do 1º mês (90% OFF)",
  robo: "Robô Instagram + WhatsApp Vecorion — 1º mês (90% OFF)",
  curso: "Curso online Vecorion — 1º mês (90% OFF)",
  app: "Aplicativo Vecorion — 1º mês (90% OFF)",
};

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
export function valorParaComecar(
  kind: string,
  packageAmountCents: number | null | undefined,
  opts: MensalOpts = {}
): ValorContratacao | null {
  const mensal = mensalCentsDe(kind, opts);
  if (mensal !== null) {
    return {
      tipo: "primeiro_mes",
      amountCents: primeiroMesCents(mensal),
      descricao: DESCRICAO_PRIMEIRO_MES[kind] ?? "Serviço Vecorion — 1º mês (90% OFF)",
    };
  }
  // Assinatura sem valor resolvido (gestão sem investimento; robô/curso com
  // preço ainda a definir): nada é cobrado.
  if (ehAssinatura(kind)) return null;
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

/**
 * Estados honestos do robô: configurado ≠ conectado ≠ testado. Nunca
 * mostrar "ativo" sem teste real registrado (estado "testado" + registro).
 */
export const ROBO_ESTADO_LABEL: Record<string, string> = {
  nao_configurado: "Ainda não configurado",
  configurado: "Configurado (aguardando conexão das contas)",
  conectado: "Conectado (aguardando teste real)",
  testado: "Testado e funcionando",
};

export const ACESSO_PROVEDOR_LABEL: Record<string, string> = {
  meta_business: "Meta Business Suite (Instagram/Facebook)",
  youtube: "YouTube Studio",
  google_maps: "Google/Maps",
  google_ads: "Google Ads",
  meta_ads: "Meta Ads (Facebook/Instagram)",
  instagram: "Instagram",
  whatsapp: "WhatsApp",
};

export const ACESSO_STATUS_LABEL: Record<string, string> = {
  pendente: "Aguardando autorização",
  autorizado: "Autorizado pelo dono",
  revogado: "Acesso revogado",
};

export const CALENDARIO_STATUS_LABEL: Record<string, string> = {
  planejado: "Planejado",
  agendado: "Agendado",
  publicado: "Publicado",
};

export const CALENDARIO_TIPO_LABEL: Record<string, string> = {
  story: "Story",
  post: "Post",
  reel: "Reel/Shorts",
  outro: "Outro",
};
