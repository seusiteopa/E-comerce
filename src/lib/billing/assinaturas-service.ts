import "server-only";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { logger } from "@/lib/logger";
import { PRECO_LOJA_CENTS, primeiroMesCents } from "@/data/servicos";
import { pixAutomaticoProvider } from "@/lib/billing/servico-pagamento";

/**
 * Assinaturas unificadas (Etapa 4): contratação por briefing, loja criada
 * direto pelo cadastro (/criar-loja) e lojas existentes vivem todas em
 * service_subscriptions, uma por loja/serviço. Loja antiga entra como
 * 'legado' (ativa, sem cobrança retroativa e sem vencimento inventado).
 */

export interface AssinaturaRow {
  id: string;
  user_id: string;
  project_id: string | null;
  store_id: string | null;
  service_kind: string;
  status: string;
  monthly_amount_cents: number;
  first_month_amount_cents: number;
  first_month_paid_at: string | null;
  current_period_end: string | null;
  next_charge_at: string | null;
  pix_automatico_status: string;
  consent_at: string | null;
  payer_email: string | null;
  origin: string | null;
  label: string | null;
  created_at: string;
}

const SELECT =
  "id, user_id, project_id, store_id, service_kind, status, monthly_amount_cents, first_month_amount_cents, first_month_paid_at, current_period_end, next_charge_at, pix_automatico_status, consent_at, payer_email, origin, label, created_at";

/**
 * Garante a assinatura da loja. Loja nova do cadastro nasce aguardando o
 * pagamento do 1º mês (90% OFF) com vencimento hoje; loja existente entra
 * como legado ativa, com a próxima cobrança só se já houver data no
 * billing atual. Tolerante às migrations 038/040 pendentes (retorna null).
 */
export async function ensureStoreSubscription(params: {
  userId: string;
  storeId: string;
  storeName: string;
  payerEmail: string | null;
  nova: boolean;
  /** Serviço da assinatura: loja (padrão) ou restaurante (serviço à parte). */
  serviceKind?: "loja" | "restaurante";
}): Promise<string | null> {
  const serviceKind = params.serviceKind ?? "loja";
  const service = createSupabaseServiceClient();
  const { data: existing } = await service
    .from("service_subscriptions")
    .select("id")
    .eq("store_id", params.storeId)
    .eq("service_kind", serviceKind)
    .maybeSingle();
  if (existing) return existing.id;

  const { data: billing } = await service
    .from("store_billing")
    .select("monthly_fee_cents, next_due_at, subscription_status")
    .eq("store_id", params.storeId)
    .maybeSingle();
  const mensal = billing?.monthly_fee_cents && billing.monthly_fee_cents > 0 ? billing.monthly_fee_cents : serviceKind === "loja" ? PRECO_LOJA_CENTS : 0;
  if (mensal <= 0) return null; // restaurante sem preço definido: nada é cobrado
  const hoje = new Date().toISOString().slice(0, 10);
  const legadoVencimento = billing?.next_due_at ? billing.next_due_at.slice(0, 10) : null;

  const base = {
    user_id: params.userId,
    store_id: params.storeId,
    service_kind: serviceKind,
    monthly_amount_cents: mensal,
    first_month_amount_cents: primeiroMesCents(mensal),
    pix_automatico_provider: pixAutomaticoProvider(),
    payer_email: params.payerEmail,
    label: params.storeName,
  };
  const { data, error } = await service
    .from("service_subscriptions")
    .insert(
      params.nova
        ? { ...base, status: "aguardando_pagamento", origin: "cadastro_loja", next_charge_at: hoje }
        : {
            ...base,
            status: billing?.subscription_status === "cancelada" ? "cancelada" : "ativa",
            origin: "legado",
            next_charge_at: legadoVencimento && legadoVencimento > hoje ? legadoVencimento : null,
          }
    )
    .select("id")
    .single();
  if (error) {
    // Migration 038/040 pendente ou corrida com outra criação: não quebra a loja.
    logger.warn("Assinatura da loja não criada (migration pendente?)", { storeId: params.storeId, error: error.message });
    const { data: retry } = await service.from("service_subscriptions").select("id").eq("store_id", params.storeId).eq("service_kind", serviceKind).maybeSingle();
    return retry?.id ?? null;
  }
  return data.id;
}

/** Assinaturas do cliente, garantindo as das lojas dele que ainda não têm. */
export async function listMySubscriptions(userId: string, payerEmail: string | null): Promise<AssinaturaRow[]> {
  const service = createSupabaseServiceClient();
  const { data: memberships } = await service
    .from("store_members")
    .select("role, stores(id, name, is_platform_owned, store_type)")
    .eq("user_id", userId)
    .eq("role", "dono");
  for (const m of memberships ?? []) {
    const store = (Array.isArray(m.stores) ? m.stores[0] : m.stores) as
      | { id: string; name: string; is_platform_owned: boolean; store_type: string }
      | null;
    if (store && !store.is_platform_owned) {
      await ensureStoreSubscription({ userId, storeId: store.id, storeName: store.name, payerEmail, nova: false, serviceKind: store.store_type === "restaurante" ? "restaurante" : "loja" });
    }
  }
  const { data, error } = await service
    .from("service_subscriptions")
    .select(SELECT)
    .eq("user_id", userId)
    .order("created_at", { ascending: true });
  if (error) {
    // Migration 038/040 pendente: aba mostra estado vazio honesto.
    logger.warn("Assinaturas não listadas (migration pendente?)", { error: error.message });
    return [];
  }
  return (data ?? []) as AssinaturaRow[];
}
