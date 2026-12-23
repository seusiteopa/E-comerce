import { daysBetween } from "@/lib/billing/invoices";

/**
 * Regras puras da aba "Minhas assinaturas" e da régua de cobrança
 * (Etapa 4 — 23/12/2026): status derivado das datas, valor da próxima
 * cobrança, passos da régua devidos e textos com placeholders.
 */

export const SERVICO_ASSINATURA_LABEL: Record<string, string> = {
  loja: "Loja virtual",
  site: "Site personalizado",
  "redes-sociais": "Redes sociais",
  "gestao-anuncios": "Gestão de anúncios",
  robo: "Robô Instagram + WhatsApp",
  curso: "Curso online",
  app: "Aplicativo",
};

export interface AssinaturaDatas {
  status: string;
  first_month_paid_at?: string | null;
  next_charge_at?: string | null;
  origin?: string | null;
}

/**
 * Status exibido ao cliente, derivado das datas (o gravado pode estar
 * atrasado em relação ao calendário): 1º mês com desconto / ativa /
 * atrasada / suspensa / cancelada / aguardando pagamento do 1º mês.
 * Loja antiga ('legado') sem próxima cobrança definida nunca vira
 * atrasada sozinha — a Vecorion define a cobrança antes.
 */
export function statusAssinatura(
  sub: AssinaturaDatas,
  today: string,
  opts: { suspendAfterDays?: number } = {}
): string {
  if (sub.status === "cancelada" || sub.status === "suspensa") return sub.status;
  if (sub.status === "aguardando_pagamento") return "aguardando_pagamento";
  if (!sub.next_charge_at) return sub.status === "primeiro_mes" ? "primeiro_mes" : "ativa";
  const atraso = daysBetween(sub.next_charge_at, today);
  if (atraso > (opts.suspendAfterDays ?? 7)) return "suspensa";
  if (atraso > 0) return "atrasada";
  return sub.status === "primeiro_mes" ? "primeiro_mes" : "ativa";
}

/** Dias até o fim do 1º mês com desconto (negativo = já passou); null fora do 1º mês. */
export function diasParaFimDoPrimeiroMes(sub: AssinaturaDatas, today: string): number | null {
  if (sub.status !== "primeiro_mes" || !sub.next_charge_at) return null;
  return daysBetween(today, sub.next_charge_at);
}

export interface ProximaCobranca {
  tipo: "primeiro_mes" | "mensalidade";
  amountCents: number;
  dueDate: string | null;
}

/** O que pagar agora: 1º mês com 90% OFF se ainda não pagou; senão a mensalidade normal. */
export function proximaCobranca(sub: {
  status: string;
  monthly_amount_cents: number;
  first_month_amount_cents: number;
  next_charge_at?: string | null;
}): ProximaCobranca {
  if (sub.status === "aguardando_pagamento") {
    return { tipo: "primeiro_mes", amountCents: sub.first_month_amount_cents, dueDate: sub.next_charge_at ?? null };
  }
  return { tipo: "mensalidade", amountCents: sub.monthly_amount_cents, dueDate: sub.next_charge_at ?? null };
}

/** Pode pagar/reativar agora (aguardando 1º mês, atrasada ou suspensa). */
export function podePagar(statusExibido: string): boolean {
  return ["aguardando_pagamento", "atrasada", "suspensa"].includes(statusExibido);
}

export type ReguaStepKey =
  | "aviso_antes" | "fim_primeiro_mes" | "vencimento" | "atraso" | "suspensao" | "reativacao";

export interface ReguaStep {
  key: string;
  label: string;
  offset_days: number;
  enabled: boolean;
  email_subject: string;
  email_template: string;
  whatsapp_template: string;
}

/** Passos padrão da régua (mesmos da migration 040; o painel edita os gravados). */
export const REGUA_PADRAO: ReguaStep[] = [
  { key: "aviso_antes", label: "Aviso antes do vencimento", offset_days: -3, enabled: true, email_subject: "Sua assinatura Vecorion vence em breve", email_template: "Olá, {nome}! A assinatura de {servico} vence em {vencimento}, no valor de {valor}. Confira em {link}.", whatsapp_template: "Olá, {nome}! Sua assinatura Vecorion de {servico} vence em {vencimento} ({valor}). Confira em {link}." },
  { key: "fim_primeiro_mes", label: "Fim do 1º mês com 90% OFF", offset_days: -3, enabled: true, email_subject: "Seu 1º mês com 90% OFF está acabando — Vecorion", email_template: "Olá, {nome}! O 1º mês com 90% OFF de {servico} termina em {vencimento}. Depois fica {valor}/mês. Confira em {link}.", whatsapp_template: "Olá, {nome}! Seu 1º mês com 90% OFF de {servico} termina em {vencimento}. Depois fica {valor}/mês. Confira em {link}." },
  { key: "vencimento", label: "No dia do vencimento", offset_days: 0, enabled: true, email_subject: "Hoje vence sua assinatura Vecorion", email_template: "Olá, {nome}! Hoje ({vencimento}) vence a assinatura de {servico} ({valor}). Pague em {link}.", whatsapp_template: "Olá, {nome}! Hoje vence sua assinatura Vecorion de {servico} ({valor}). Pague em {link}." },
  { key: "atraso", label: "Em atraso", offset_days: 1, enabled: true, email_subject: "Assinatura Vecorion em atraso", email_template: "Olá, {nome}! A assinatura de {servico} venceu em {vencimento} ({valor}). Pague para reativar: {link}.", whatsapp_template: "Olá, {nome}! Sua assinatura Vecorion de {servico} está em atraso ({valor}). Pague para reativar: {link}." },
  { key: "suspensao", label: "Suspensão por atraso", offset_days: 7, enabled: true, email_subject: "Assinatura Vecorion suspensa por atraso", email_template: "Olá, {nome}! A assinatura de {servico} foi suspensa por atraso ({valor}). Pague em {link} para reativar.", whatsapp_template: "Olá, {nome}! Sua assinatura Vecorion de {servico} foi suspensa por atraso ({valor}). Pague para reativar: {link}." },
  { key: "reativacao", label: "Reativação após pagamento", offset_days: 0, enabled: true, email_subject: "Assinatura Vecorion reativada", email_template: "Olá, {nome}! Pagamento confirmado: {servico} reativado. Próxima cobrança em {vencimento} ({valor}).", whatsapp_template: "Olá, {nome}! Pagamento confirmado e assinatura Vecorion de {servico} reativada. Próxima cobrança em {vencimento} ({valor})." },
];

/**
 * Passo da régua devido hoje para uma assinatura (no máximo um por dia:
 * o mais avançado que já venceu). 'fim_primeiro_mes' substitui o aviso
 * genérico quando a cobrança é o fim do 1º mês com desconto; 'reativacao'
 * não entra aqui (dispara no pagamento, não pelo calendário).
 */
export function passoDaReguaDevido(
  sub: AssinaturaDatas,
  steps: ReguaStep[],
  today: string
): ReguaStep | null {
  if (sub.status === "cancelada" || !sub.next_charge_at) return null;
  const dias = daysBetween(sub.next_charge_at, today); // negativo = antes do vencimento
  const primeiroMes = sub.status === "primeiro_mes";
  const candidatos = steps.filter((s) => {
    if (!s.enabled || s.key === "reativacao") return false;
    if (s.key === "fim_primeiro_mes") return primeiroMes && dias >= s.offset_days;
    if (s.key === "aviso_antes" && primeiroMes) return false; // o aviso do 1º mês cobre
    return dias >= s.offset_days;
  });
  if (!candidatos.length) return null;
  // O passo mais avançado (maior offset) é o que vale hoje.
  return candidatos.sort((a, b) => b.offset_days - a.offset_days)[0];
}

/** Troca {nome} {servico} {valor} {vencimento} {link} no texto da régua. */
export function renderReguaTemplate(
  template: string,
  vars: { nome: string; servico: string; valor: string; vencimento: string; link: string }
): string {
  return template
    .replaceAll("{nome}", vars.nome)
    .replaceAll("{servico}", vars.servico)
    .replaceAll("{valor}", vars.valor)
    .replaceAll("{vencimento}", vars.vencimento)
    .replaceAll("{link}", vars.link);
}

/** Telefone brasileiro para wa.me (só dígitos, com 55 na frente); null se inválido. */
export function whatsappDigits(phone: string | null | undefined): string | null {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (digits.length === 12 || digits.length === 13) return digits.startsWith("55") ? digits : null;
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return null;
}
