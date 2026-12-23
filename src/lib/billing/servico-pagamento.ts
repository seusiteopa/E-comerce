import "server-only";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { logger } from "@/lib/logger";
import { primeiroMesCents } from "@/data/servicos";
import { ehAssinatura, fimDoPeriodo, mensalCentsDe } from "@/lib/billing/contratacao";

/**
 * Contratação de serviço (Etapa 2): assinatura do 1º mês com 90% OFF +
 * autorização do Pix Automático, ou pacote fechado de imagens/vídeos.
 *
 * Pix Automático: o Mercado Pago não expõe hoje uma API documentada de
 * Pix Automático para a conta da plataforma (conferido em 23/12/2026).
 * A estrutura é trocável por provedor (PIX_AUTOMATICO_PROVIDER): a
 * autorização do cliente fica registrada com consentimento e estado
 * "pendente_configuracao" até um provedor confirmar — nunca fingir ativa.
 * Enquanto isso, a cobrança mensal segue pelo fluxo de cobranças da
 * plataforma (Pix enviado ao cliente), como já acontece nas lojas.
 */
export function pixAutomaticoProvider(): string {
  return process.env.PIX_AUTOMATICO_PROVIDER?.trim() || "mercadopago";
}

/**
 * Garante a assinatura do projeto. Tolerante às migrations 038/039 pendentes.
 * Sem mensal resolvido (robô/curso sem preço configurado, gestão sem
 * investimento) não cria assinatura e nada é cobrado. Se o valor mudar
 * antes do pagamento do 1º mês (investimento atualizado no briefing ou
 * preço definido no painel), a assinatura aguardando pagamento acompanha.
 */
export async function ensureServiceSubscription(params: {
  userId: string;
  projectId: string;
  kind: string;
  payerEmail: string | null;
  /** Mensal já resolvido (gestão = 20% do investimento; robô/curso = preço do painel). */
  mensalCents?: number | null;
  briefingData?: Record<string, unknown> | null;
}): Promise<string | null> {
  if (!ehAssinatura(params.kind)) return null;
  let mensal = params.mensalCents ?? mensalCentsDe(params.kind);
  if (mensal === null) {
    const { mensalDoProjeto } = await import("@/lib/billing/precos-servicos");
    mensal = await mensalDoProjeto(params.kind, params.projectId, params.briefingData);
  }
  if (mensal === null || mensal <= 0) return null;
  const service = createSupabaseServiceClient();
  const { data: existing } = await service
    .from("service_subscriptions")
    .select("id, status, monthly_amount_cents")
    .eq("project_id", params.projectId)
    .eq("service_kind", params.kind)
    .maybeSingle();
  if (existing) {
    if (existing.status === "aguardando_pagamento" && existing.monthly_amount_cents !== mensal) {
      await service
        .from("service_subscriptions")
        .update({
          monthly_amount_cents: mensal,
          first_month_amount_cents: primeiroMesCents(mensal),
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id);
    }
    return existing.id;
  }
  const { data, error } = await service
    .from("service_subscriptions")
    .insert({
      user_id: params.userId,
      project_id: params.projectId,
      service_kind: params.kind,
      monthly_amount_cents: mensal,
      first_month_amount_cents: primeiroMesCents(mensal),
      pix_automatico_provider: pixAutomaticoProvider(),
      payer_email: params.payerEmail,
    })
    .select("id")
    .single();
  if (error) {
    // Migration 038 ainda não aplicada: o briefing não pode quebrar por isso.
    logger.warn("Assinatura do serviço não criada (migration 038 pendente?)", { error: error.message });
    return null;
  }
  return data.id;
}

/**
 * Aplica o status real do Pix da contratação (webhook ou conferência na tela).
 * Idempotente: pagamento já baixado não muda de novo.
 */
export async function applyServicePayment(
  paymentId: string,
  status: "aprovado" | "recusado" | "pendente" | "cancelado" | "reembolsado"
): Promise<void> {
  if (status === "pendente") return;
  const service = createSupabaseServiceClient();
  // client_app_id existe a partir da migration 041 (taxa da Play Store).
  let { data: payment } = await service
    .from("service_payments")
    .select("id, status, kind, project_id, subscription_id, user_id, amount_cents, client_app_id")
    .eq("id", paymentId)
    .maybeSingle();
  if (!payment) {
    const fallback = await service
      .from("service_payments")
      .select("id, status, kind, project_id, subscription_id, user_id, amount_cents")
      .eq("id", paymentId)
      .maybeSingle();
    payment = fallback.data ? { ...fallback.data, client_app_id: null } : null;
  }
  if (!payment || payment.status === "pago") return;

  if (status !== "aprovado") {
    await service
      .from("service_payments")
      .update({ status: status === "recusado" ? "recusado" : "cancelado", updated_at: new Date().toISOString() })
      .eq("id", paymentId)
      .eq("status", "pendente");
    return;
  }

  const now = new Date().toISOString();
  const { data: updated } = await service
    .from("service_payments")
    .update({ status: "pago", paid_at: now, updated_at: now })
    .eq("id", paymentId)
    .eq("status", "pendente")
    .select("id")
    .maybeSingle();
  if (!updated) return; // outro aviso já baixou

  // Taxa única da Play Store paga: pedido entra na fila de publicação manual.
  if (payment.kind === "play_store" && payment.client_app_id) {
    await service
      .from("client_apps")
      .update({
        play_store_status: "solicitado",
        play_store_fee_cents: payment.amount_cents,
        play_store_paid_at: now,
        updated_at: now,
      })
      .eq("id", payment.client_app_id);
    logger.info("Taxa da Play Store paga", { paymentId, appId: payment.client_app_id });
    return;
  }

  if (payment.subscription_id && (payment.kind === "primeiro_mes" || payment.kind === "mensalidade")) {
    const { data: sub } = await service
      .from("service_subscriptions")
      .select("id, store_id, status, next_charge_at, service_kind")
      .eq("id", payment.subscription_id)
      .maybeSingle();
    // Mensalidade paga adiantada/atrasada: o período conta do vencimento
    // (não perde dias de quem pagou antes, nem ganha de quem atrasou).
    const base =
      payment.kind === "mensalidade" && sub?.next_charge_at && sub.next_charge_at > now.slice(0, 10)
        ? `${sub.next_charge_at}T12:00:00Z`
        : now;
    const periodEnd = fimDoPeriodo(base);
    const estavaSuspensaOuAtrasada = sub?.status === "suspensa" || sub?.status === "atrasada";
    const patch = {
      status: payment.kind === "primeiro_mes" ? "primeiro_mes" : "ativa",
      ...(payment.kind === "primeiro_mes" ? { first_month_paid_at: now } : {}),
      current_period_end: periodEnd,
      next_charge_at: periodEnd,
      updated_at: now,
    };
    const { error: patchError } = await service
      .from("service_subscriptions")
      .update({ ...patch, suspended_at: null })
      .eq("id", payment.subscription_id);
    if (patchError) {
      // Migration 040 pendente (sem suspended_at): baixa sem essa coluna.
      await service.from("service_subscriptions").update(patch).eq("id", payment.subscription_id);
    }
    // Loja vinculada: painel reativado junto com a assinatura da LOJA
    // (a assinatura do aplicativo não mexe no billing da loja).
    if (sub?.store_id && sub.service_kind === "loja") {
      await service
        .from("store_billing")
        .update({ subscription_status: "ativa", last_payment_at: now, next_due_at: `${periodEnd}T12:00:00Z`, updated_at: now })
        .eq("store_id", sub.store_id);
    }
    const { recordPlatformEvent } = await import("@/lib/analytics/record");
    await recordPlatformEvent({
      event: "assinatura",
      userId: payment.user_id,
      storeId: sub?.store_id ?? null,
      projectId: payment.project_id,
      metadata: { kind: payment.kind, service_kind: sub?.service_kind ?? null, amount_cents: payment.amount_cents },
    });
    // Aviso de reativação da régua (só se Fabricio ligou a régua no painel).
    if (estavaSuspensaOuAtrasada) {
      const { enviarAvisoReativacao } = await import("@/lib/billing/regua-service");
      await enviarAvisoReativacao(payment.subscription_id).catch(() => undefined);
    }
  }
  logger.info("Pagamento de contratação aprovado", { paymentId, kind: payment.kind });
}
