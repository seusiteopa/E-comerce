"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePlatformAdmin } from "@/lib/platform";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { ActionResult, actionSuccess, actionError } from "@/lib/action-result";

/**
 * Etapa 5 no painel de briefings: preços configuráveis do aplicativo
 * (mensal por loja/site + taxa única opcional da Play Store), pedidos de
 * APK/Play Store para executar e ativação de domínio próprio.
 * Valor vazio = "valor a definir" e nada é cobrado — nunca inventar.
 */

async function assertOwner(): Promise<boolean> {
  try {
    await requirePlatformAdmin();
    return true;
  } catch {
    return false;
  }
}

function refresh() {
  revalidatePath("/plataforma/briefings", "layout");
  revalidatePath("/conta", "layout");
  revalidatePath("/servicos", "layout");
  revalidatePath("/", "layout");
}

const idSchema = z.string().uuid();
const valorSchema = z.number().int().positive().max(10_000_000).nullable();

/** Define (ou limpa) a mensalidade do app e a taxa única da Play Store. */
export async function setAppPricesAction(
  mensalCents: number | null,
  playStoreTaxaCents: number | null
): Promise<ActionResult> {
  if (!valorSchema.safeParse(mensalCents).success || !valorSchema.safeParse(playStoreTaxaCents).success) {
    return actionError("Informe valores válidos ou deixe vazio para “valor a definir”.");
  }
  if (!(await assertOwner())) return actionError("Acesso restrito ao dono da plataforma.");
  const service = createSupabaseServiceClient();
  const { error } = await service
    .from("platform_service_prices")
    .upsert(
      {
        service_kind: "app",
        monthly_amount_cents: mensalCents,
        one_time_amount_cents: playStoreTaxaCents,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "service_kind" }
    );
  if (error) return actionError("Não foi possível salvar os preços do aplicativo (migration 041 aplicada?).");
  refresh();
  return actionSuccess(undefined);
}

const pedidoSchema = z.object({
  apkStatus: z.enum(["nao_solicitado", "solicitado", "em_geracao", "pronto"]).optional(),
  apkUrl: z.string().trim().max(600).optional().default(""),
  playStoreStatus: z
    .enum(["nao_solicitado", "aguardando_valor", "aguardando_pagamento", "solicitado", "em_publicacao", "publicado"])
    .optional(),
  playStoreUrl: z.string().trim().max(600).optional().default(""),
  adminNote: z.string().trim().max(500).optional().default(""),
});

/**
 * Atualiza o pedido de APK/Play Store de um aplicativo: Fabricio gera o APK
 * (ex.: PWABuilder/Bubblewrap a partir do manifest do app), cola o link de
 * download aqui e o cliente baixa no card. Play Store: publica manualmente
 * na conta de desenvolvedor da Vecorion e cola o link da loja.
 */
export async function updateAppRequestAction(appId: string, input: unknown): Promise<ActionResult> {
  if (!idSchema.safeParse(appId).success) return actionError("Dados inválidos.");
  const parsed = pedidoSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0]?.message ?? "Confira os dados.");
  if (parsed.data.apkStatus === "pronto" && !/^https:\/\//.test(parsed.data.apkUrl)) {
    return actionError("Para marcar o APK como pronto, cole o link https de download do arquivo.");
  }
  if (parsed.data.playStoreStatus === "publicado" && parsed.data.playStoreUrl && !/^https:\/\//.test(parsed.data.playStoreUrl)) {
    return actionError("Cole o link https do aplicativo na Play Store.");
  }
  if (!(await assertOwner())) return actionError("Acesso restrito ao dono da plataforma.");
  const service = createSupabaseServiceClient();
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (parsed.data.apkStatus) patch.apk_status = parsed.data.apkStatus;
  if (parsed.data.apkUrl) patch.apk_url = parsed.data.apkUrl;
  if (parsed.data.playStoreStatus) patch.play_store_status = parsed.data.playStoreStatus;
  if (parsed.data.playStoreUrl) patch.play_store_url = parsed.data.playStoreUrl;
  if (parsed.data.adminNote) patch.admin_note = parsed.data.adminNote;
  const { error } = await service.from("client_apps").update(patch).eq("id", appId);
  if (error) return actionError("Não foi possível atualizar o pedido (migration 041 aplicada?).");
  refresh();
  return actionSuccess(undefined);
}

/**
 * Ativa (ou recusa) o domínio próprio depois do passo manual no Netlify:
 * adicionar o domínio ao site vecorion (Domain management → Add domain),
 * confirmar o DNS do cliente e aguardar o HTTPS. Só então o endereço
 * público muda; até aqui o endereço atual segue funcionando.
 */
export async function setDomainStatusAction(input: {
  storeId?: string;
  projectId?: string;
  acao: "ativar" | "aguardando_configuracao" | "recusar";
}): Promise<ActionResult> {
  if (input.storeId && !idSchema.safeParse(input.storeId).success) return actionError("Dados inválidos.");
  if (input.projectId && !idSchema.safeParse(input.projectId).success) return actionError("Dados inválidos.");
  if (!(await assertOwner())) return actionError("Acesso restrito ao dono da plataforma.");
  const service = createSupabaseServiceClient();
  const table = input.storeId ? "stores" : "service_projects";
  const id = (input.storeId ?? input.projectId) as string;
  const { data: row } = await service
    .from(table)
    .select("custom_domain_requested, custom_domain_status")
    .eq("id", id)
    .maybeSingle();
  if (!row?.custom_domain_requested) return actionError("Nenhum domínio solicitado aqui.");

  const patch: Record<string, unknown> =
    input.acao === "ativar"
      ? { custom_domain: row.custom_domain_requested, custom_domain_status: "ativo" }
      : input.acao === "recusar"
        ? { custom_domain_status: "recusado" }
        : { custom_domain_status: "aguardando_configuracao" };
  if (table === "service_projects") patch.updated_at = new Date().toISOString();
  const { error } = await service.from(table).update(patch).eq("id", id);
  if (error) return actionError("Não foi possível atualizar o domínio (migration 041 aplicada? domínio já em uso?).");
  refresh();
  return actionSuccess(undefined);
}
