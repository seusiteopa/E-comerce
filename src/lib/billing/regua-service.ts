import "server-only";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { logger } from "@/lib/logger";
import { formatarReais } from "@/data/servicos";
import { sendTransactionalEmail } from "@/lib/integrations/email";
import {
  REGUA_PADRAO, SERVICO_ASSINATURA_LABEL, passoDaReguaDevido, proximaCobranca,
  renderReguaTemplate, statusAssinatura, whatsappDigits, type ReguaStep,
} from "@/lib/billing/assinaturas";
import type { AssinaturaRow } from "@/lib/billing/assinaturas-service";

/**
 * Régua de cobrança (Etapa 4): aviso antes do vencimento, fim do 1º mês,
 * vencimento, atraso, suspensão e reativação — por e-mail e WhatsApp,
 * com textos/prazos configuráveis no painel (/plataforma/cobrancas).
 *
 * NADA é enviado sem Fabricio ligar a régua (enabled nasce false).
 * E-mail sai pelo Brevo já existente. WhatsApp automático só com provedor
 * configurado em env (WHATSAPP_API_URL + WHATSAPP_API_TOKEN, POST JSON
 * {to, text}); sem provedor, o aviso fica registrado como
 * 'pendente_configuracao' e aparece na fila do painel com link wa.me
 * para envio manual — nunca marcado como enviado sem ter saído.
 */

export interface ReguaSettings {
  enabled: boolean;
  email_enabled: boolean;
  whatsapp_enabled: boolean;
  grace_days: number;
  suspend_after_days: number;
}

const SETTINGS_PADRAO: ReguaSettings = {
  enabled: false, email_enabled: true, whatsapp_enabled: true, grace_days: 3, suspend_after_days: 7,
};

export async function getReguaSettings(): Promise<ReguaSettings> {
  const service = createSupabaseServiceClient();
  const { data, error } = await service
    .from("billing_dunning_settings")
    .select("enabled, email_enabled, whatsapp_enabled, grace_days, suspend_after_days")
    .eq("id", 1)
    .maybeSingle();
  if (error || !data) return SETTINGS_PADRAO;
  return data as ReguaSettings;
}

export async function getReguaSteps(): Promise<ReguaStep[]> {
  const service = createSupabaseServiceClient();
  const { data, error } = await service
    .from("billing_dunning_steps")
    .select("key, label, offset_days, enabled, email_subject, email_template, whatsapp_template")
    .order("offset_days");
  if (error || !data?.length) return REGUA_PADRAO;
  return data as ReguaStep[];
}

function brDate(iso: string | null): string {
  return iso ? new Date(`${iso}T12:00:00Z`).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "—";
}

function linkAssinaturas(): string {
  const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? "";
  return `${origin}/conta/assinaturas`;
}

async function dadosDoCliente(userId: string, payerEmail: string | null) {
  const service = createSupabaseServiceClient();
  const [{ data: profile }, auth] = await Promise.all([
    service.from("profiles").select("full_name, phone").eq("id", userId).maybeSingle(),
    service.auth.admin.getUserById(userId).catch(() => ({ data: { user: null } })),
  ]);
  return {
    nome: (profile?.full_name ?? "").trim().split(/\s+/)[0] || "cliente",
    phone: profile?.phone ?? null,
    email: payerEmail || auth.data.user?.email || null,
  };
}

async function enviarWhatsApp(phone: string | null, texto: string): Promise<{ status: string; detail: string }> {
  const url = process.env.WHATSAPP_API_URL?.trim();
  const token = process.env.WHATSAPP_API_TOKEN?.trim();
  const digits = whatsappDigits(phone);
  if (!digits) return { status: "pendente_configuracao", detail: "Cliente sem WhatsApp válido no cadastro." };
  if (!url || !token) {
    return { status: "pendente_configuracao", detail: "Provedor de WhatsApp não configurado (WHATSAPP_API_URL/TOKEN); enviar pela fila do painel." };
  }
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ to: digits, text: texto }),
      signal: AbortSignal.timeout(8000),
    });
    return response.ok
      ? { status: "enviado", detail: "Enviado pelo provedor configurado." }
      : { status: "falhou", detail: `Provedor respondeu HTTP ${response.status}.` };
  } catch (error) {
    return { status: "falhou", detail: error instanceof Error ? error.message.slice(0, 200) : "Falha no provedor." };
  }
}

/** Envia (e registra) um passo da régua para uma assinatura, sem repetir o mesmo período. */
async function enviarPasso(
  sub: AssinaturaRow,
  step: ReguaStep,
  settings: ReguaSettings,
  periodKey: string
): Promise<number> {
  const service = createSupabaseServiceClient();
  const cliente = await dadosDoCliente(sub.user_id, sub.payer_email);
  const cobranca = proximaCobranca(sub);
  const vars = {
    nome: cliente.nome,
    servico: sub.label || SERVICO_ASSINATURA_LABEL[sub.service_kind] || sub.service_kind,
    valor: formatarReais(cobranca.amountCents),
    vencimento: brDate(sub.next_charge_at),
    link: linkAssinaturas(),
  };
  let enviados = 0;

  const canais: { channel: "email" | "whatsapp"; run: () => Promise<{ status: string; detail: string }> }[] = [];
  if (settings.email_enabled) {
    canais.push({
      channel: "email",
      run: async () => {
        if (!cliente.email) return { status: "pendente_configuracao", detail: "Cliente sem e-mail." };
        try {
          await sendTransactionalEmail({
            event: "cobranca_assinatura",
            to: { email: cliente.email, name: cliente.nome },
            data: { subject: renderReguaTemplate(step.email_subject, vars), body: renderReguaTemplate(step.email_template, vars) },
          });
          return { status: "enviado", detail: "Enviado pelo Brevo." };
        } catch (error) {
          return { status: "falhou", detail: error instanceof Error ? error.message.slice(0, 200) : "Falha no e-mail." };
        }
      },
    });
  }
  if (settings.whatsapp_enabled) {
    canais.push({
      channel: "whatsapp",
      run: () => enviarWhatsApp(cliente.phone, renderReguaTemplate(step.whatsapp_template, vars)),
    });
  }

  for (const { channel, run } of canais) {
    // Reserva o registro antes de enviar: o unique impede duplicar em corridas.
    const { error: reservaError } = await service.from("billing_notice_log").insert({
      subscription_id: sub.id, user_id: sub.user_id, step_key: step.key,
      channel, period_key: periodKey, status: "pendente_configuracao", detail: "Processando.",
    });
    if (reservaError) continue; // já registrado neste período (ou migration pendente)
    const resultado = await run();
    await service
      .from("billing_notice_log")
      .update({ status: resultado.status, detail: resultado.detail })
      .eq("subscription_id", sub.id).eq("step_key", step.key).eq("channel", channel).eq("period_key", periodKey);
    if (resultado.status === "enviado") enviados += 1;
  }
  return enviados;
}

/**
 * Rotina diária da régua (chamada pela rotina de cobrança existente):
 * atualiza atrasada/suspensa, suspende a loja vinculada quando passa do
 * prazo configurado e envia o passo devido. Desligada = não faz nada.
 */
export async function runReguaRoutine(): Promise<{ ativa: boolean; avisos: number; suspensas: number }> {
  const settings = await getReguaSettings();
  if (!settings.enabled) return { ativa: false, avisos: 0, suspensas: 0 };

  const service = createSupabaseServiceClient();
  const steps = await getReguaSteps();
  const today = new Date().toISOString().slice(0, 10);
  const { data: subs, error } = await service
    .from("service_subscriptions")
    .select("id, user_id, project_id, store_id, service_kind, status, monthly_amount_cents, first_month_amount_cents, first_month_paid_at, current_period_end, next_charge_at, pix_automatico_status, consent_at, payer_email, origin, label, created_at")
    .in("status", ["aguardando_pagamento", "primeiro_mes", "ativa", "atrasada"])
    .not("next_charge_at", "is", null)
    .limit(500);
  if (error) {
    logger.warn("Régua não executada (migration 040 pendente?)", { error: error.message });
    return { ativa: true, avisos: 0, suspensas: 0 };
  }

  let avisos = 0;
  let suspensas = 0;
  for (const sub of (subs ?? []) as AssinaturaRow[]) {
    const exibido = statusAssinatura(sub, today, { suspendAfterDays: settings.suspend_after_days });
    if (exibido === "suspensa" && sub.status !== "suspensa") {
      await service
        .from("service_subscriptions")
        .update({ status: "suspensa", suspended_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq("id", sub.id);
      if (sub.store_id && sub.service_kind === "loja") {
        // Painel da loja bloqueado até pagar (regra já existente de autorização).
        // Assinatura do aplicativo suspensa fecha só o app, não a loja.
        await service.from("store_billing").update({ subscription_status: "pausada", updated_at: new Date().toISOString() }).eq("store_id", sub.store_id);
      }
      suspensas += 1;
      sub.status = "suspensa";
    } else if (exibido === "atrasada" && sub.status !== "atrasada" && sub.status !== "aguardando_pagamento") {
      await service.from("service_subscriptions").update({ status: "atrasada", updated_at: new Date().toISOString() }).eq("id", sub.id);
      sub.status = "atrasada";
    }
    const passo = passoDaReguaDevido(sub, steps, today);
    if (passo && sub.next_charge_at) {
      avisos += await enviarPasso(sub, passo, settings, sub.next_charge_at);
    }
  }
  logger.info("Régua de cobrança executada", { avisos, suspensas });
  return { ativa: true, avisos, suspensas };
}

/** Aviso de reativação após pagamento de assinatura atrasada/suspensa. */
export async function enviarAvisoReativacao(subscriptionId: string): Promise<void> {
  const settings = await getReguaSettings();
  if (!settings.enabled) return;
  const service = createSupabaseServiceClient();
  const steps = await getReguaSteps();
  const step = steps.find((s) => s.key === "reativacao" && s.enabled);
  if (!step) return;
  const { data: sub } = await service
    .from("service_subscriptions")
    .select("id, user_id, project_id, store_id, service_kind, status, monthly_amount_cents, first_month_amount_cents, first_month_paid_at, current_period_end, next_charge_at, pix_automatico_status, consent_at, payer_email, origin, label, created_at")
    .eq("id", subscriptionId)
    .maybeSingle();
  if (!sub) return;
  await enviarPasso(sub as AssinaturaRow, step, settings, `reativacao:${(sub as AssinaturaRow).next_charge_at ?? ""}`);
}
