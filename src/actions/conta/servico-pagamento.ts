"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAuthenticatedProfile } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { rateLimit, TOO_MANY_MESSAGE } from "@/lib/security/rate-limit";
import { ActionResult, actionSuccess, actionError } from "@/lib/action-result";
import { logger } from "@/lib/logger";
import { createPixPayment, fetchPaymentStatus } from "@/lib/integrations/mercadopago";
import { ehAssinatura, valorParaComecar } from "@/lib/billing/contratacao";
import { applyServicePayment, ensureServiceSubscription } from "@/lib/billing/servico-pagamento";

export interface PixContratacao {
  paymentId: string;
  amountCents: number;
  qrCode: string;
  qrCodeBase64: string;
  jaPago: boolean;
}

async function ownProject(projectId: string) {
  const profile = await requireAuthenticatedProfile();
  const service = createSupabaseServiceClient();
  const { data: project } = await service
    .from("service_projects")
    .select("id, user_id, kind, title, status, package_amount_cents")
    .eq("id", projectId)
    .maybeSingle();
  if (!project || project.user_id !== profile.id) return null;
  return { profile, project };
}

/**
 * Gera (ou reaproveita) o Pix para começar o serviço:
 * assinatura = 1º mês com 90% OFF + consentimento do Pix Automático no
 * valor normal a partir do 2º mês; imagens/vídeos = pacote fechado.
 */
export async function startServicePaymentAction(
  projectId: string,
  consentPixAutomatico: boolean
): Promise<ActionResult<PixContratacao>> {
  if (!z.string().uuid().safeParse(projectId).success) return actionError("Dados inválidos.");
  let ctx;
  try {
    ctx = await ownProject(projectId);
  } catch {
    return actionError("Entre na sua conta para continuar.");
  }
  if (!ctx) return actionError("Pedido não encontrado.");
  const { profile, project } = ctx;

  const { mensalOptsDoProjeto } = await import("@/lib/billing/precos-servicos");
  const opts = await mensalOptsDoProjeto(project.kind, projectId);
  const valor = valorParaComecar(project.kind, project.package_amount_cents, opts);
  if (!valor) {
    if (project.kind === "robo" || project.kind === "curso") {
      return actionError("O valor deste serviço ainda está a definir na Vecorion. Seu briefing já está registrado e nada é cobrado por enquanto — assim que o valor for definido, ele aparece aqui.");
    }
    if (project.kind === "gestao-anuncios") {
      return actionError("Informe o investimento mensal em anúncios no briefing para calcular a taxa de gestão (20%).");
    }
    return actionError("O valor do pacote ainda não foi fechado. Assim que a Vecorion definir, ele aparece aqui para você aprovar e pagar.");
  }
  if (ehAssinatura(project.kind) && !consentPixAutomatico) {
    return actionError("Para contratar, autorize o Pix Automático no valor normal a partir do 2º mês.");
  }
  if (!(await rateLimit("servico-pagamento", 10, 60 * 60))) return actionError(TOO_MANY_MESSAGE);

  const service = createSupabaseServiceClient();
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const email = user?.email;
  if (!email) return actionError("Sua conta precisa ter um e-mail para gerar o Pix.");

  // Já pago: não cobra de novo.
  const { data: paid } = await service
    .from("service_payments")
    .select("id, amount_cents")
    .eq("project_id", projectId)
    .eq("kind", valor.tipo)
    .eq("status", "pago")
    .maybeSingle();
  if (paid) {
    return actionSuccess({ paymentId: paid.id, amountCents: paid.amount_cents, qrCode: "", qrCodeBase64: "", jaPago: true });
  }

  const subscriptionId = await ensureServiceSubscription({
    userId: profile.id,
    projectId,
    kind: project.kind,
    payerEmail: email,
  });
  if (subscriptionId && ehAssinatura(project.kind)) {
    // Consentimento registrado; a ativação no provedor é o passo pendente.
    await service
      .from("service_subscriptions")
      .update({ consent_at: new Date().toISOString(), payer_email: email, updated_at: new Date().toISOString() })
      .eq("id", subscriptionId)
      .is("consent_at", null);
  }

  // Reaproveita Pix pendente do mesmo valor (não gera cobrança duplicada).
  const { data: pending } = await service
    .from("service_payments")
    .select("id, amount_cents, pix_qr_code, pix_qr_code_base64")
    .eq("project_id", projectId)
    .eq("kind", valor.tipo)
    .eq("status", "pendente")
    .eq("amount_cents", valor.amountCents)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (pending?.pix_qr_code && pending.pix_qr_code_base64) {
    return actionSuccess({
      paymentId: pending.id,
      amountCents: pending.amount_cents,
      qrCode: pending.pix_qr_code,
      qrCodeBase64: pending.pix_qr_code_base64,
      jaPago: false,
    });
  }

  const { data: payment, error: insertError } = await service
    .from("service_payments")
    .insert({
      user_id: profile.id,
      project_id: projectId,
      subscription_id: subscriptionId,
      kind: valor.tipo,
      amount_cents: valor.amountCents,
    })
    .select("id")
    .single();
  if (insertError || !payment) {
    logger.error("Erro ao registrar pagamento da contratação", { error: insertError?.message });
    return actionError("Não foi possível gerar o Pix agora. Tente novamente.");
  }

  try {
    const pix = await createPixPayment({
      orderId: `servico:${payment.id}`,
      totalAmount: valor.amountCents / 100,
      description: valor.descricao,
      payerEmail: email,
    });
    await service
      .from("service_payments")
      .update({ pix_payment_id: pix.paymentId, pix_qr_code: pix.qrCode, pix_qr_code_base64: pix.qrCodeBase64, updated_at: new Date().toISOString() })
      .eq("id", payment.id);
    return actionSuccess({
      paymentId: payment.id,
      amountCents: valor.amountCents,
      qrCode: pix.qrCode,
      qrCodeBase64: pix.qrCodeBase64,
      jaPago: false,
    });
  } catch (error) {
    await service.from("service_payments").update({ status: "cancelado", updated_at: new Date().toISOString() }).eq("id", payment.id);
    logger.error("Falha ao gerar Pix da contratação", { error: error instanceof Error ? error.message : String(error) });
    return actionError("Não foi possível gerar o Pix agora. Tente novamente em instantes.");
  }
}

/** Confere no Mercado Pago se o Pix já caiu (a tela chama enquanto o QR está aberto). */
export async function checkServicePaymentAction(paymentId: string): Promise<ActionResult<{ pago: boolean }>> {
  if (!z.string().uuid().safeParse(paymentId).success) return actionError("Dados inválidos.");
  let profile;
  try {
    profile = await requireAuthenticatedProfile();
  } catch {
    return actionError("Entre na sua conta para continuar.");
  }
  const service = createSupabaseServiceClient();
  const { data: payment } = await service
    .from("service_payments")
    .select("id, user_id, status, pix_payment_id")
    .eq("id", paymentId)
    .maybeSingle();
  if (!payment || payment.user_id !== profile.id) return actionError("Pagamento não encontrado.");
  if (payment.status === "pago") return actionSuccess({ pago: true });
  if (!payment.pix_payment_id) return actionSuccess({ pago: false });

  try {
    const remote = await fetchPaymentStatus(payment.pix_payment_id);
    if (remote.status === "approved") {
      await applyServicePayment(paymentId, "aprovado");
      revalidatePath("/conta", "layout");
      return actionSuccess({ pago: true });
    }
    if (remote.status === "rejected") await applyServicePayment(paymentId, "recusado");
    if (remote.status === "cancelled") await applyServicePayment(paymentId, "cancelado");
  } catch (error) {
    logger.warn("Falha ao conferir Pix da contratação", { error: error instanceof Error ? error.message : String(error) });
  }
  return actionSuccess({ pago: false });
}

/** Cliente confirma a entrega de imagens/vídeos ou pede ajuste, pelo card. */
export async function clientDecisionAction(
  projectId: string,
  decision: "confirmado" | "ajuste_solicitado",
  note: string
): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(projectId).success) return actionError("Dados inválidos.");
  if (decision !== "confirmado" && decision !== "ajuste_solicitado") return actionError("Dados inválidos.");
  const cleanNote = note.trim().slice(0, 1000);
  if (decision === "ajuste_solicitado" && cleanNote.length < 3) {
    return actionError("Conte o que precisa de ajuste.");
  }
  let ctx;
  try {
    ctx = await ownProject(projectId);
  } catch {
    return actionError("Entre na sua conta para continuar.");
  }
  if (!ctx) return actionError("Pedido não encontrado.");
  if (ctx.project.kind !== "imagens" && ctx.project.kind !== "videos") {
    return actionError("A confirmação pelo card vale para imagens e vídeos.");
  }
  const service = createSupabaseServiceClient();
  const patch: Record<string, unknown> = {
    client_decision: decision,
    client_decision_note: cleanNote || null,
    client_decision_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  // Confirmou: pedido pronto/finalizado. Pediu ajuste: volta para produção.
  patch.status = decision === "confirmado" ? "publicado" : "producao";
  const { error } = await service.from("service_projects").update(patch).eq("id", projectId);
  if (error) return actionError("Não foi possível registrar agora. Tente novamente.");
  const { notifyPlatformOwner } = await import("@/lib/push/send");
  await notifyPlatformOwner({
    title: decision === "confirmado" ? "Cliente confirmou a entrega" : "Cliente pediu ajuste",
    body: ctx.project.title,
    url: "/plataforma/briefings",
  }).catch(() => undefined);
  revalidatePath("/conta", "layout");
  revalidatePath("/plataforma/briefings", "layout");
  return actionSuccess(undefined);
}
