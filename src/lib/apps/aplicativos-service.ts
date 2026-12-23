import "server-only";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { logger } from "@/lib/logger";
import { estadoDoApp, type AppEstado } from "@/lib/apps/aplicativos";
import type { AssinaturaDatas } from "@/lib/billing/assinaturas";

/**
 * Leitura dos aplicativos do cliente (Etapa 5). Tolerante à migration 041
 * pendente: sem a tabela client_apps, as telas mostram o estado honesto
 * (nenhum app ainda / valor a definir) sem quebrar.
 */

export interface ClientAppRow {
  id: string;
  user_id: string;
  store_id: string | null;
  project_id: string | null;
  subscription_id: string | null;
  slug: string;
  name: string;
  icon_url: string | null;
  target_path: string;
  apk_status: string;
  apk_url: string | null;
  apk_requested_at: string | null;
  play_store_status: string;
  play_store_fee_cents: number | null;
  play_store_paid_at: string | null;
  play_store_url: string | null;
  play_store_requested_at: string | null;
  admin_note: string | null;
  created_at: string;
}

export const CLIENT_APP_SELECT =
  "id, user_id, store_id, project_id, subscription_id, slug, name, icon_url, target_path, apk_status, apk_url, apk_requested_at, play_store_status, play_store_fee_cents, play_store_paid_at, play_store_url, play_store_requested_at, admin_note, created_at";

export interface AppComEstado {
  app: ClientAppRow;
  estado: AppEstado;
  assinatura: (AssinaturaDatas & { id: string; monthly_amount_cents: number; first_month_amount_cents: number; consent_at: string | null }) | null;
}

/** Assinaturas dos apps (para derivar o estado pela régua da Etapa 4). */
async function assinaturasDosApps(apps: ClientAppRow[]): Promise<Map<string, AppComEstado["assinatura"]>> {
  const ids = apps.map((a) => a.subscription_id).filter(Boolean) as string[];
  const map = new Map<string, AppComEstado["assinatura"]>();
  if (!ids.length) return map;
  const service = createSupabaseServiceClient();
  const { data } = await service
    .from("service_subscriptions")
    .select("id, status, first_month_paid_at, next_charge_at, origin, monthly_amount_cents, first_month_amount_cents, consent_at")
    .in("id", ids);
  for (const sub of data ?? []) map.set(sub.id, sub as AppComEstado["assinatura"]);
  return map;
}

export async function comEstado(apps: ClientAppRow[]): Promise<AppComEstado[]> {
  const subs = await assinaturasDosApps(apps);
  const today = new Date().toISOString().slice(0, 10);
  return apps.map((app) => {
    const assinatura = app.subscription_id ? subs.get(app.subscription_id) ?? null : null;
    return { app, assinatura, estado: estadoDoApp(assinatura, today) };
  });
}

/** Aplicativos do cliente (um por loja/site transformado). */
export async function listMyApps(userId: string): Promise<AppComEstado[]> {
  const service = createSupabaseServiceClient();
  const { data, error } = await service
    .from("client_apps")
    .select(CLIENT_APP_SELECT)
    .eq("user_id", userId)
    .order("created_at", { ascending: true });
  if (error) {
    logger.warn("Aplicativos não listados (migration 041 pendente?)", { error: error.message });
    return [];
  }
  return comEstado((data ?? []) as ClientAppRow[]);
}

/** App de uma loja ou de um projeto (site), se já foi transformado. */
export async function appDaLojaOuSite(params: {
  storeId?: string;
  projectId?: string;
}): Promise<AppComEstado | null> {
  const service = createSupabaseServiceClient();
  let query = service.from("client_apps").select(CLIENT_APP_SELECT);
  if (params.storeId) query = query.eq("store_id", params.storeId);
  else if (params.projectId) query = query.eq("project_id", params.projectId);
  else return null;
  const { data, error } = await query.maybeSingle();
  if (error || !data) return null;
  const [com] = await comEstado([data as ClientAppRow]);
  return com ?? null;
}

/** App pelo endereço público /app/<slug> (tela de abertura do aplicativo). */
export async function appPorSlug(slug: string): Promise<AppComEstado | null> {
  const service = createSupabaseServiceClient();
  const { data, error } = await service
    .from("client_apps")
    .select(CLIENT_APP_SELECT)
    .eq("slug", slug)
    .maybeSingle();
  if (error || !data) return null;
  const [com] = await comEstado([data as ClientAppRow]);
  return com ?? null;
}

/**
 * A loja tem aplicativo ativo? (decide se o manifest instalável da loja é
 * servido). Loja da plataforma (Loja Vecorion modelo) é tratada à parte.
 */
export async function lojaTemAppAtivo(storeId: string): Promise<boolean> {
  const com = await appDaLojaOuSite({ storeId });
  return com?.estado === "ativo" || com?.estado === "atrasado";
}

/** Resumo simples do app para o card "Transformar em aplicativo". */
export function resumoDoApp(com: AppComEstado | null) {
  if (!com) return null;
  return {
    id: com.app.id,
    slug: com.app.slug,
    name: com.app.name,
    iconUrl: com.app.icon_url,
    estado: com.estado,
    apkStatus: com.app.apk_status,
    apkUrl: com.app.apk_url,
    playStoreStatus: com.app.play_store_status,
    playStoreUrl: com.app.play_store_url,
    assinatura: com.assinatura
      ? {
          id: com.assinatura.id,
          monthlyCents: com.assinatura.monthly_amount_cents,
          firstMonthCents: com.assinatura.first_month_amount_cents,
          jaAutorizou: Boolean(com.assinatura.consent_at),
        }
      : null,
  };
}
