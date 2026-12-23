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
        ? { custom_domain_status: "recusado", custom_domain_requested: null }
        : { custom_domain_status: "aguardando_configuracao" };
  if (table === "service_projects") patch.updated_at = new Date().toISOString();
  const { error } = await service.from(table).update(patch).eq("id", id);
  if (error) return actionError("Não foi possível atualizar o domínio (migration 041 aplicada? domínio já em uso?).");
  refresh();
  return actionSuccess(undefined);
}

/**
 * Aprovação do APK pelo Fabricio: um toque aprova e dispara a geração.
 * Caminho principal (gratuito, pré-programado para toda loja): GitHub
 * Actions no próprio repositório compila o APK e avisa pelo callback
 * /api/apk/callback, que marca pronto sozinho. Alternativa: serviço em
 * APK_BUILDER_URL. Sem nenhum dos dois, fica "em geração" (honesto) e o
 * painel oferece a configuração pronta.
 */
export async function aprovarEGerarApkAction(
  appId: string,
  origem: string
): Promise<ActionResult<{ gerado: boolean; mensagem: string }>> {
  if (!idSchema.safeParse(appId).success) return actionError("Dados inválidos.");
  if (!(await assertOwner())) return actionError("Acesso restrito ao dono da plataforma.");
  const service = createSupabaseServiceClient();
  const { data: app } = await service
    .from("client_apps")
    .select("id, slug, name, icon_url, apk_status, target_path")
    .eq("id", appId)
    .maybeSingle();
  if (!app) return actionError("Aplicativo não encontrado.");

  await service
    .from("client_apps")
    .update({ apk_status: "em_geracao", admin_note: "APK aprovado pelo painel; geração disparada.", updated_at: new Date().toISOString() })
    .eq("id", appId);

  // Geração automática gratuita via GitHub Actions (toda loja já nasce
  // pré-programada; depende só da pessoa pedir e do Fabricio aprovar).
  if (process.env.GITHUB_APK_TOKEN?.trim()) {
    const { pacoteApk } = await import("@/lib/apps/apk");
    const { dispararGeracaoApkGithub } = await import("@/lib/apps/apk-github");
    const pacote = pacoteApk({ slug: app.slug, nome: app.name, origem, iconUrl: app.icon_url, targetPath: app.target_path });
    const disparo = await dispararGeracaoApkGithub({ appId, pacote, origem });
    if (!disparo.ok) {
      await service
        .from("client_apps")
        .update({ admin_note: disparo.mensagem, updated_at: new Date().toISOString() })
        .eq("id", appId);
    }
    refresh();
    return actionSuccess({ gerado: false, mensagem: disparo.mensagem });
  }

  const builderUrl = process.env.APK_BUILDER_URL?.trim();
  if (!builderUrl) {
    refresh();
    return actionSuccess({
      gerado: false,
      mensagem:
        "Aprovado. Para gerar sozinho nas próximas, falta a configuração única: GITHUB_APK_TOKEN e APK_CALLBACK_SECRET no Netlify e APK_CALLBACK_SECRET nos Secrets do GitHub. Enquanto isso, baixe a configuração pronta aqui no painel, gere o APK (Bubblewrap/PWABuilder) e cole o link.",
    });
  }

  try {
    const { pacoteApk } = await import("@/lib/apps/apk");
    const pacote = pacoteApk({ slug: app.slug, nome: app.name, origem, iconUrl: app.icon_url, targetPath: app.target_path });
    const headers: Record<string, string> = { "content-type": "application/json" };
    if (process.env.APK_BUILDER_TOKEN) headers.authorization = `Bearer ${process.env.APK_BUILDER_TOKEN}`;
    const res = await fetch(builderUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(pacote),
      signal: AbortSignal.timeout(120_000),
    });
    const data = (await res.json().catch(() => null)) as { apkUrl?: string } | null;
    if (!res.ok || !data?.apkUrl || !/^https:\/\//.test(data.apkUrl)) {
      await service
        .from("client_apps")
        .update({ admin_note: `Serviço de geração respondeu sem link do APK (HTTP ${res.status}).`, updated_at: new Date().toISOString() })
        .eq("id", appId);
      refresh();
      return actionSuccess({ gerado: false, mensagem: "Aprovado, mas o serviço de geração não devolveu o arquivo. Estado ficou em geração." });
    }
    await service
      .from("client_apps")
      .update({ apk_status: "pronto", apk_url: data.apkUrl, admin_note: "APK gerado automaticamente após aprovação.", updated_at: new Date().toISOString() })
      .eq("id", appId);
    refresh();
    return actionSuccess({ gerado: true, mensagem: "APK gerado e pronto para o cliente baixar." });
  } catch {
    refresh();
    return actionSuccess({ gerado: false, mensagem: "Aprovado, mas não foi possível falar com o serviço de geração agora. Estado ficou em geração." });
  }
}

/**
 * Confere o apontamento DNS do domínio próprio: www deve apontar (CNAME)
 * para vecorion.netlify.app. Se estiver certo, avança para
 * "aguardando configuração" (adicionar no Netlify + HTTPS, depois ativar).
 */
export async function verificarDnsDominioAction(input: {
  storeId?: string;
  projectId?: string;
}): Promise<ActionResult<{ apontado: boolean; mensagem: string }>> {
  if (input.storeId && !idSchema.safeParse(input.storeId).success) return actionError("Dados inválidos.");
  if (input.projectId && !idSchema.safeParse(input.projectId).success) return actionError("Dados inválidos.");
  if (!(await assertOwner())) return actionError("Acesso restrito ao dono da plataforma.");
  const service = createSupabaseServiceClient();
  const table = input.storeId ? "stores" : "service_projects";
  const id = (input.storeId ?? input.projectId) as string;
  const { data: row } = await service.from(table).select("custom_domain_requested").eq("id", id).maybeSingle();
  const dominio = row?.custom_domain_requested as string | null;
  if (!dominio) return actionError("Nenhum domínio solicitado aqui.");

  const { resolveCname } = await import("node:dns/promises");
  let apontado = false;
  try {
    const cnames = await resolveCname(`www.${dominio}`);
    apontado = cnames.some((c) => c.replace(/\.$/, "").toLowerCase() === "vecorion.netlify.app");
  } catch {
    apontado = false;
  }
  if (apontado) {
    const patch: Record<string, unknown> = { custom_domain_status: "aguardando_configuracao" };
    if (table === "service_projects") patch.updated_at = new Date().toISOString();
    await service.from(table).update(patch).eq("id", id);
    refresh();
    return actionSuccess({
      apontado: true,
      mensagem: `DNS certo: www.${dominio} aponta para a Vecorion. Agora adicione o domínio no Netlify, aguarde o HTTPS e toque em Ativar domínio.`,
    });
  }
  return actionSuccess({
    apontado: false,
    mensagem: `Ainda não: www.${dominio} não aponta para vecorion.netlify.app. Peça ao cliente conferir o CNAME onde comprou o domínio (pode levar algumas horas para propagar).`,
  });
}
