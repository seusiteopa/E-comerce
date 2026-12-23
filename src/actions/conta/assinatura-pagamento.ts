"use server";

import { z } from "zod";
import { requireAuthenticatedProfile } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { rateLimit, TOO_MANY_MESSAGE } from "@/lib/security/rate-limit";
import { ActionResult, actionSuccess, actionError } from "@/lib/action-result";
import { logger } from "@/lib/logger";
import { createPixPayment } from "@/lib/integrations/mercadopago";
import { SERVICO_ASSINATURA_LABEL, podePagar, proximaCobranca, statusAssinatura } from "@/lib/billing/assinaturas";
import type { PixContratacao } from "@/actions/conta/servico-pagamento";

/**
 * Pagar/reativar uma assinatura pela aba "Minhas assinaturas" (Etapa 4):
 * 1º mês com 90% OFF quando ainda não pagou (loja do cadastro incluída,
 * com consentimento do Pix Automático) ou a mensalidade normal quando
 * atrasada/suspensa. Reaproveita service_payments + webhook 'servico:'.
 */
export async function startSubscriptionPaymentAction(
  subscriptionId: string,
  consentPixAutomatico: boolean
): Promise<ActionResult<PixContratacao>> {
  if (!z.string().uuid().safeParse(subscriptionId).success) return actionError("Dados inválidos.");
  let profile;
  try {
    profile = await requireAuthenticatedProfile();
  } catch {
    return actionError("Entre na sua conta para continuar.");
  }
  const service = createSupabaseServiceClient();
  const { data: sub } = await service
    .from("service_subscriptions")
    .select("id, user_id, project_id, store_id, service_kind, status, monthly_amount_cents, first_month_amount_cents, next_charge_at, consent_at, label")
    .eq("id", subscriptionId)
    .maybeSingle();
  if (!sub || sub.user_id !== profile.id) return actionError("Assinatura não encontrada.");

  const today = new Date().toISOString().slice(0, 10);
  const exibido = statusAssinatura(sub, today);
  if (!podePagar(exibido)) {
    return actionError("Esta assinatura não tem pagamento pendente agora.");
  }
  const cobranca = proximaCobranca(sub);
  if (cobranca.tipo === "primeiro_mes" && !sub.consent_at && !consentPixAutomatico) {
    return actionError("Para contratar, autorize o Pix Automático no valor normal a partir do 2º mês.");
  }
  if (!(await rateLimit("assinatura-pagamento", 10, 60 * 60))) return actionError(TOO_MANY_MESSAGE);

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const email = user?.email;
  if (!email) return actionError("Sua conta precisa ter um e-mail para gerar o Pix.");

  if (cobranca.tipo === "primeiro_mes" && !sub.consent_at) {
    await service
      .from("service_subscriptions")
      .update({ consent_at: new Date().toISOString(), payer_email: email, updated_at: new Date().toISOString() })
      .eq("id", sub.id);
  }

  // Reaproveita Pix pendente do mesmo tipo/valor (não duplica cobrança).
  const { data: pending } = await service
    .from("service_payments")
    .select("id, amount_cents, pix_qr_code, pix_qr_code_base64")
    .eq("subscription_id", sub.id)
    .eq("kind", cobranca.tipo)
    .eq("status", "pendente")
    .eq("amount_cents", cobranca.amountCents)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (pending?.pix_qr_code && pending.pix_qr_code_base64) {
    return actionSuccess({ paymentId: pending.id, amountCents: pending.amount_cents, qrCode: pending.pix_qr_code, qrCodeBase64: pending.pix_qr_code_base64, jaPago: false });
  }

  const insert: Record<string, unknown> = {
    user_id: profile.id,
    project_id: sub.project_id,
    subscription_id: sub.id,
    kind: cobranca.tipo,
    amount_cents: cobranca.amountCents,
    due_date: cobranca.dueDate,
  };
  let { data: payment, error: insertError } = await service.from("service_payments").insert(insert).select("id").single();
  if (insertError) {
    // Migration 040 pendente (sem due_date): registra sem a coluna.
    delete insert.due_date;
    ({ data: payment, error: insertError } = await service.from("service_payments").insert(insert).select("id").single());
  }
  if (insertError || !payment) {
    logger.error("Erro ao registrar pagamento da assinatura", { error: insertError?.message });
    return actionError("Não foi possível gerar o Pix agora. Tente novamente.");
  }

  const nome = sub.label || SERVICO_ASSINATURA_LABEL[sub.service_kind] || "Serviço Vecorion";
  try {
    const pix = await createPixPayment({
      orderId: `servico:${payment.id}`,
      totalAmount: cobranca.amountCents / 100,
      description: cobranca.tipo === "primeiro_mes" ? `${nome} Vecorion — 1º mês (90% OFF)` : `${nome} Vecorion — mensalidade`,
      payerEmail: email,
    });
    await service
      .from("service_payments")
      .update({ pix_payment_id: pix.paymentId, pix_qr_code: pix.qrCode, pix_qr_code_base64: pix.qrCodeBase64, updated_at: new Date().toISOString() })
      .eq("id", payment.id);
    return actionSuccess({ paymentId: payment.id, amountCents: cobranca.amountCents, qrCode: pix.qrCode, qrCodeBase64: pix.qrCodeBase64, jaPago: false });
  } catch (error) {
    await service.from("service_payments").update({ status: "cancelado", updated_at: new Date().toISOString() }).eq("id", payment.id);
    logger.error("Falha ao gerar Pix da assinatura", { error: error instanceof Error ? error.message : String(error) });
    return actionError("Não foi possível gerar o Pix agora. Tente novamente em instantes.");
  }
}
