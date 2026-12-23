"use server";

import { revalidatePath } from "next/cache";
import { createHash } from "crypto";
import { z } from "zod";
import { requireAuthenticatedProfile } from "@/lib/auth";
import { requirePlatformAdmin } from "@/lib/platform";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { rateLimit, TOO_MANY_MESSAGE } from "@/lib/security/rate-limit";
import { ActionResult, actionSuccess, actionError } from "@/lib/action-result";
import { logger } from "@/lib/logger";
import { createPixPayment } from "@/lib/integrations/mercadopago";
import { primeiroMesCents } from "@/data/servicos";
import { getPrecosApp } from "@/lib/billing/precos-servicos";
import { pixAutomaticoProvider } from "@/lib/billing/servico-pagamento";
import { normalizarDominio, slugDoApp } from "@/lib/apps/aplicativos";
import { appDaLojaOuSite, type ClientAppRow } from "@/lib/apps/aplicativos-service";
import type { PixContratacao } from "@/actions/conta/servico-pagamento";

/**
 * Etapa 5 — "Transformar em aplicativo", APK, Play Store opcional e domínio
 * próprio, a partir do card da loja/site do cliente.
 *
 * - Transformar acrescenta MAIS UMA assinatura mensal por loja/site (valor
 *   configurável no painel; vazio = "valor a definir", nada cobrado; 90%
 *   OFF no 1º mês). A assinatura aparece em Minhas assinaturas e segue a
 *   régua de atraso/suspensão da Etapa 4.
 * - APK: pedido registrado para a Vecorion gerar (não existe geração de APK
 *   no servidor da Netlify — sem fingir que o arquivo existe).
 * - Play Store: taxa única configurável, paga à parte no Pix; pedido
 *   registrado no painel de briefings para publicação manual na conta de
 *   desenvolvedor da Vecorion. Sem transferência em nenhum caso.
 * - Domínio próprio: cliente informa, segue o DNS, e o endereço atual só
 *   muda quando a Vecorion ativar depois do apontamento confirmado.
 */

const idSchema = z.string().uuid();

function refresh() {
  revalidatePath("/conta", "layout");
  revalidatePath("/plataforma/briefings", "layout");
}

async function profileOrNull() {
  try {
    return await requireAuthenticatedProfile();
  } catch {
    return null;
  }
}

interface Alvo {
  storeId: string | null;
  projectId: string | null;
  nome: string;
  iconUrl: string | null;
  targetPath: string;
  gratis?: boolean;
}

/** Loja do cliente (só o dono transforma) ou site dele (projeto kind site). */
async function resolverAlvo(
  userId: string,
  input: { storeId?: string; projectId?: string },
  exigirEntrega = true
): Promise<Alvo | null> {
  const service = createSupabaseServiceClient();
  if (input.storeId) {
    const { data: member } = await service
      .from("store_members")
      .select("role, stores(id, slug, name, logo_url, is_platform_owned)")
      .eq("store_id", input.storeId)
      .eq("user_id", userId)
      .maybeSingle();
    let store = (Array.isArray(member?.stores) ? member?.stores[0] : member?.stores) as
      | { id: string; slug: string; name: string; logo_url: string | null; is_platform_owned: boolean }
      | null
      | undefined;
    if (!store) {
      const { data } = await service.from("stores").select("id, slug, name, logo_url, is_platform_owned").eq("id", input.storeId).maybeSingle();
      store = data ?? undefined;
    }
    if (!store) return null;
    // Loja Vecorion (da plataforma): só o administrador transforma, sem pagamento.
    if (store.is_platform_owned) {
      const admin = await requirePlatformAdmin().then(() => true, () => false);
      if (!admin) return null;
      return { storeId: store.id, projectId: null, nome: store.name, iconUrl: store.logo_url, targetPath: `/lojas/${store.slug}`, gratis: true };
    }
    if (!member || member.role !== "dono") return null;
    return {
      storeId: store.id,
      projectId: null,
      nome: store.name,
      iconUrl: store.logo_url,
      targetPath: `/lojas/${store.slug}`,
    };
  }
  if (input.projectId) {
    const { data: project } = await service
      .from("service_projects")
      .select("id, user_id, kind, title, delivery_url, delivery_og_image_url, legacy_brief_id")
      .eq("id", input.projectId)
      .maybeSingle();
    if (!project || project.user_id !== userId || project.kind !== "site" && project.kind !== "curso") return null;
    let targetPath = project.delivery_url?.trim() || "";
    if (!targetPath && project.legacy_brief_id) {
      const { data: brief } = await service
        .from("service_briefs")
        .select("site_slug, business")
        .eq("id", project.legacy_brief_id)
        .maybeSingle();
      if (brief?.site_slug) targetPath = `/sites/${brief.site_slug}`;
    }
    if (!targetPath && exigirEntrega) return null;
    return {
      storeId: null,
      projectId: project.id,
      nome: project.title,
      iconUrl: project.delivery_og_image_url,
      targetPath: targetPath.slice(0, 300),
    };
  }
  return null;
}

/**
 * Cria (ou completa) o aplicativo da loja/site + a assinatura adicional.
 * Se o valor mensal ainda estiver vazio no painel, o app fica registrado
 * como "valor a definir" e nada é cobrado; quando a Vecorion definir o
 * valor, tocar de novo aqui cria a assinatura com 90% OFF no 1º mês.
 */
export async function transformarEmAppAction(input: {
  storeId?: string;
  projectId?: string;
}): Promise<ActionResult<{ appSlug: string; estado: string }>> {
  if (input.storeId && !idSchema.safeParse(input.storeId).success) return actionError("Dados inválidos.");
  if (input.projectId && !idSchema.safeParse(input.projectId).success) return actionError("Dados inválidos.");
  const profile = await profileOrNull();
  if (!profile) return actionError("Entre na sua conta para continuar.");
  const alvo = await resolverAlvo(profile.id, input);
  if (!alvo) {
    return actionError(
      input.projectId
        ? "Este site ainda não tem endereço entregue para virar aplicativo."
        : "Loja não encontrada na sua conta."
    );
  }
  if (!(await rateLimit("transformar-app", 10, 60 * 60))) return actionError(TOO_MANY_MESSAGE);

  const service = createSupabaseServiceClient();
  const precos = await getPrecosApp();
  const existente = await appDaLojaOuSite({ storeId: alvo.storeId ?? undefined, projectId: alvo.projectId ?? undefined });

  let app: ClientAppRow | null = existente?.app ?? null;
  if (!app) {
    const slug = slugDoApp(alvo.nome, (alvo.storeId ?? alvo.projectId ?? "").replace(/-/g, ""));
    const { data, error } = await service
      .from("client_apps")
      .insert({
        user_id: profile.id,
        store_id: alvo.storeId,
        project_id: alvo.projectId,
        slug,
        name: alvo.nome.slice(0, 60),
        icon_url: alvo.iconUrl,
        target_path: alvo.targetPath,
      })
      .select("*")
      .single();
    if (error || !data) {
      logger.warn("Aplicativo não criado (migration 041 pendente?)", { error: error?.message });
      return actionError("Não foi possível registrar o aplicativo agora (a Vecorion precisa concluir a atualização do sistema).");
    }
    app = data as ClientAppRow;
  }

  // Assinatura adicional do app: só com valor definido no painel.
  if (!app.subscription_id && precos.mensalCents && precos.mensalCents < 0) { // gratuito por enquanto: nunca cobra
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();
    const hoje = new Date().toISOString().slice(0, 10);
    const { data: sub, error: subError } = await service
      .from("service_subscriptions")
      .insert({
        user_id: profile.id,
        store_id: alvo.storeId,
        project_id: alvo.projectId,
        service_kind: "app",
        status: "aguardando_pagamento",
        monthly_amount_cents: precos.mensalCents,
        first_month_amount_cents: primeiroMesCents(precos.mensalCents),
        next_charge_at: hoje,
        pix_automatico_provider: pixAutomaticoProvider(),
        payer_email: user?.email ?? null,
        origin: "transformar_app",
        label: `Aplicativo — ${alvo.nome}`.slice(0, 120),
      })
      .select("id")
      .single();
    if (subError || !sub) {
      logger.warn("Assinatura do app não criada (migration 041 pendente?)", { error: subError?.message });
      return actionError("Aplicativo registrado, mas a assinatura não pôde ser criada agora. Fale com a Vecorion.");
    }
    await service
      .from("client_apps")
      .update({ subscription_id: sub.id, updated_at: new Date().toISOString() })
      .eq("id", app.id);
    app = { ...app, subscription_id: sub.id };
  }

  // Preço mudou no painel antes do 1º pagamento: a assinatura acompanha.
  if (app.subscription_id && precos.mensalCents && existente?.assinatura?.status === "aguardando_pagamento") {
    if (existente.assinatura.monthly_amount_cents !== precos.mensalCents) {
      await service
        .from("service_subscriptions")
        .update({
          monthly_amount_cents: precos.mensalCents,
          first_month_amount_cents: primeiroMesCents(precos.mensalCents),
          updated_at: new Date().toISOString(),
        })
        .eq("id", app.subscription_id);
    }
  }

  refresh();
  const estado = "ativo"; // gratuito por enquanto
  return actionSuccess({ appSlug: app.slug, estado: existente && existente.estado !== "aguardando_valor" ? existente.estado : estado });
}

async function meuApp(userId: string, appId: string): Promise<ClientAppRow | null> {
  const service = createSupabaseServiceClient();
  const { data } = await service.from("client_apps").select("*").eq("id", appId).maybeSingle();
  const app = (data ?? null) as ClientAppRow | null;
  return app && app.user_id === userId ? app : null;
}


/** Dono do app ou administrador da plataforma (Loja Vecorion). */
async function meuAppOuAdmin(userId: string, appId: string): Promise<ClientAppRow | null> {
  const app = await meuApp(userId, appId);
  if (app) return app;
  const admin = await requirePlatformAdmin().then(() => true, () => false);
  if (!admin) return null;
  const service = createSupabaseServiceClient();
  const { data } = await service.from("client_apps").select("*").eq("id", appId).maybeSingle();
  return (data ?? null) as ClientAppRow | null;
}

/**
 * Assinatura de upload do ícone do aplicativo: só o dono do app (ou o
 * administrador, na Loja Vecorion) envia, direto do navegador ao Cloudinary,
 * como logo/banner — sem passar pela Function.
 */
export async function assinaturaUploadIconeAppAction(appId: string): Promise<ActionResult<{ cloudName: string; apiKey: string; timestamp: number; signature: string; folder: string }>> {
  if (!idSchema.safeParse(appId).success) return actionError("Dados inválidos.");
  const profile = await profileOrNull();
  if (!profile) return actionError("Entre na sua conta para continuar.");
  const app = await meuAppOuAdmin(profile.id, appId);
  if (!app) return actionError("Aplicativo não encontrado.");
  if (!(await rateLimit("icone-app", 20, 60 * 60))) return actionError(TOO_MANY_MESSAGE);
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) return actionError("Envio de imagem indisponível agora. Fale com a Vecorion.");
  const folder = `apps/${app.id}/icone`;
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHash("sha1").update(`folder=${folder}&timestamp=${timestamp}${apiSecret}`).digest("hex");
  return actionSuccess({ cloudName, apiKey, timestamp, signature, folder });
}

/** Salva o ícone escolhido pelo cliente; o manifest do app e da loja passa a usá-lo. */
export async function atualizarIconeAppAction(appId: string, iconUrl: string): Promise<ActionResult<{ iconUrl: string }>> {
  if (!idSchema.safeParse(appId).success) return actionError("Dados inválidos.");
  const url = iconUrl.trim();
  if (!/^https:\/\/[^\s]+$/.test(url) || url.length > 500) return actionError("Imagem inválida. Envie o ícone de novo.");
  const profile = await profileOrNull();
  if (!profile) return actionError("Entre na sua conta para continuar.");
  const app = await meuAppOuAdmin(profile.id, appId);
  if (!app) return actionError("Aplicativo não encontrado.");
  const service = createSupabaseServiceClient();
  const { error } = await service
    .from("client_apps")
    .update({ icon_url: url, updated_at: new Date().toISOString() })
    .eq("id", app.id);
  if (error) return actionError("Não foi possível salvar o ícone agora. Tente novamente.");
  refresh();
  return actionSuccess({ iconUrl: url });
}

/** Pedido de APK para baixar direto pelo navegador (a Vecorion gera o arquivo). */
export async function solicitarApkAction(appId: string): Promise<ActionResult> {
  if (!idSchema.safeParse(appId).success) return actionError("Dados inválidos.");
  const profile = await profileOrNull();
  if (!profile) return actionError("Entre na sua conta para continuar.");
  const app = await meuApp(profile.id, appId);
  if (!app) return actionError("Aplicativo não encontrado.");
  if (app.apk_status === "pronto" && app.apk_url) return actionSuccess(undefined);
  if (app.apk_status === "solicitado" || app.apk_status === "em_geracao") return actionSuccess(undefined);
  const com = await appDaLojaOuSite({ storeId: app.store_id ?? undefined, projectId: app.project_id ?? undefined });
  if (!com || (com.estado !== "ativo" && com.estado !== "atrasado")) {
    return actionError("O APK é gerado depois que a assinatura do aplicativo estiver ativa (1º mês pago).");
  }
  if (!(await rateLimit("solicitar-apk", 5, 60 * 60))) return actionError(TOO_MANY_MESSAGE);
  const service = createSupabaseServiceClient();
  const { error } = await service
    .from("client_apps")
    .update({ apk_status: "solicitado", apk_requested_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", app.id);
  if (error) return actionError("Não foi possível registrar o pedido de APK agora.");
  refresh();
  return actionSuccess(undefined);
}

/**
 * Play Store opcional: registra o pedido e, com a taxa única definida no
 * painel, gera o Pix dela (à parte, uma única vez). Taxa vazia = pedido
 * registrado como "valor a definir" e nada cobrado. A publicação é manual,
 * na conta de desenvolvedor da Vecorion, sem transferência do app.
 */
export async function solicitarPlayStoreAction(appId: string): Promise<ActionResult<PixContratacao | null>> {
  if (!idSchema.safeParse(appId).success) return actionError("Dados inválidos.");
  const profile = await profileOrNull();
  if (!profile) return actionError("Entre na sua conta para continuar.");
  const app = await meuApp(profile.id, appId);
  if (!app) return actionError("Aplicativo não encontrado.");
  if (["solicitado", "em_publicacao", "publicado"].includes(app.play_store_status)) {
    return actionSuccess(null);
  }
  const com = await appDaLojaOuSite({ storeId: app.store_id ?? undefined, projectId: app.project_id ?? undefined });
  if (!com || (com.estado !== "ativo" && com.estado !== "atrasado")) {
    return actionError("A publicação na Play Store é pedida depois que a assinatura do aplicativo estiver ativa (1º mês pago).");
  }
  if (!(await rateLimit("solicitar-play-store", 5, 60 * 60))) return actionError(TOO_MANY_MESSAGE);

  const service = createSupabaseServiceClient();
  const precos = await getPrecosApp();
  if (!precos.playStoreTaxaCents) {
    await service
      .from("client_apps")
      .update({
        play_store_status: "aguardando_valor",
        play_store_requested_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", app.id);
    refresh();
    return actionSuccess(null);
  }

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const email = user?.email;
  if (!email) return actionError("Sua conta precisa ter um e-mail para gerar o Pix.");

  // Reaproveita Pix pendente da mesma taxa (não duplica cobrança).
  const { data: pending } = await service
    .from("service_payments")
    .select("id, amount_cents, pix_qr_code, pix_qr_code_base64")
    .eq("client_app_id", app.id)
    .eq("kind", "play_store")
    .eq("status", "pendente")
    .eq("amount_cents", precos.playStoreTaxaCents)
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
      project_id: app.project_id,
      subscription_id: app.subscription_id,
      client_app_id: app.id,
      kind: "play_store",
      amount_cents: precos.playStoreTaxaCents,
    })
    .select("id")
    .single();
  if (insertError || !payment) {
    logger.error("Erro ao registrar taxa da Play Store", { error: insertError?.message });
    return actionError("Não foi possível gerar o Pix agora. Tente novamente.");
  }

  await service
    .from("client_apps")
    .update({
      play_store_status: "aguardando_pagamento",
      play_store_fee_cents: precos.playStoreTaxaCents,
      play_store_requested_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", app.id);

  try {
    const pix = await createPixPayment({
      orderId: `servico:${payment.id}`,
      totalAmount: precos.playStoreTaxaCents / 100,
      description: `Publicação na Play Store — aplicativo ${app.name} (taxa única)`,
      payerEmail: email,
    });
    await service
      .from("service_payments")
      .update({ pix_payment_id: pix.paymentId, pix_qr_code: pix.qrCode, pix_qr_code_base64: pix.qrCodeBase64, updated_at: new Date().toISOString() })
      .eq("id", payment.id);
    refresh();
    return actionSuccess({
      paymentId: payment.id,
      amountCents: precos.playStoreTaxaCents,
      qrCode: pix.qrCode,
      qrCodeBase64: pix.qrCodeBase64,
      jaPago: false,
    });
  } catch (error) {
    await service.from("service_payments").update({ status: "cancelado", updated_at: new Date().toISOString() }).eq("id", payment.id);
    logger.error("Falha ao gerar Pix da Play Store", { error: error instanceof Error ? error.message : String(error) });
    return actionError("Não foi possível gerar o Pix agora. Tente novamente em instantes.");
  }
}

/**
 * Domínio próprio da loja/site: registra o pedido e as instruções DNS são
 * mostradas no card. O endereço atual continua funcionando; a Vecorion
 * ativa depois de adicionar o domínio no Netlify e confirmar o DNS.
 * A loja/site continua dentro do sistema, com as assinaturas ativas.
 */
export async function informarDominioAction(input: {
  storeId?: string;
  projectId?: string;
  dominio: string;
}): Promise<ActionResult<{ dominio: string }>> {
  if (input.storeId && !idSchema.safeParse(input.storeId).success) return actionError("Dados inválidos.");
  if (input.projectId && !idSchema.safeParse(input.projectId).success) return actionError("Dados inválidos.");
  const profile = await profileOrNull();
  if (!profile) return actionError("Entre na sua conta para continuar.");
  const dominio = normalizarDominio(input.dominio);
  if (!dominio) return actionError("Informe um domínio válido, como minhaloja.com.br (sem espaços).");
  const alvo = await resolverAlvo(profile.id, input, false);
  if (!alvo) return actionError("Loja/site não encontrado na sua conta.");
  if (!(await rateLimit("informar-dominio", 10, 60 * 60))) return actionError(TOO_MANY_MESSAGE);

  const service = createSupabaseServiceClient();
  // O mesmo domínio não pode pertencer a duas lojas/sites.
  const [lojaComDominio, projetoComDominio] = await Promise.all([
    service.from("stores").select("id").or(`custom_domain.eq.${dominio},custom_domain_requested.eq.${dominio}`).limit(2),
    service.from("service_projects").select("id").or(`custom_domain.eq.${dominio},custom_domain_requested.eq.${dominio}`).limit(2),
  ]);
  const donoAtual = alvo.storeId ?? alvo.projectId;
  const conflito =
    (lojaComDominio.data ?? []).some((r) => r.id !== donoAtual) ||
    (projetoComDominio.data ?? []).some((r) => r.id !== donoAtual);
  if (conflito) return actionError("Este domínio já está em uso ou solicitado em outra loja/site.");

  const patch = {
    custom_domain_requested: dominio,
    custom_domain_status: "aguardando_dns",
    custom_domain_requested_at: new Date().toISOString(),
  };
  const { error } = alvo.storeId
    ? await service.from("stores").update(patch).eq("id", alvo.storeId)
    : await service.from("service_projects").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", alvo.projectId as string);
  if (error) {
    logger.warn("Domínio não registrado (migration 041 pendente?)", { error: error.message });
    return actionError("Não foi possível registrar o domínio agora (a Vecorion precisa concluir a atualização do sistema).");
  }
  refresh();
  return actionSuccess({ dominio });
}
