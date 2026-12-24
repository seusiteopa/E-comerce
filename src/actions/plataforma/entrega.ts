"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePlatformAdmin } from "@/lib/platform";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { ActionResult, actionSuccess, actionError } from "@/lib/action-result";
import { validateSiteDelivery } from "@/lib/sites/entrega";
import { fileInputSchema, MAX_ENTREGA_MIDIAS } from "@/lib/briefing/arquivos";

const idSchema = z.string().uuid();

async function assertOwner(): Promise<boolean> {
  try {
    await requirePlatformAdmin();
    return true;
  } catch {
    return false;
  }
}

function refresh(id: string) {
  revalidatePath(`/plataforma/briefings/${id}`);
  revalidatePath("/conta", "layout");
}

/** Salva o arquivo do site (HTML) e o endereço dele. O cliente só vê depois da liberação. */
export async function saveBriefSiteAction(briefId: string, slugInput: string, html: string): Promise<ActionResult> {
  if (!idSchema.safeParse(briefId).success) return actionError("Dados inválidos.");
  if (!(await assertOwner())) return actionError("Acesso restrito ao dono da plataforma.");
  const slug = slugInput.trim().toLowerCase();
  const invalid = validateSiteDelivery(slug, html);
  if (invalid) return actionError(invalid);

  const service = createSupabaseServiceClient();
  const { data: brief } = await service.from("service_briefs").select("id, kind").eq("id", briefId).maybeSingle();
  if (!brief) return actionError("Pedido não encontrado.");
  if (brief.kind !== "site") return actionError("Só pedidos de site recebem arquivo de site.");

  const { data: otherSite } = await service.from("site_deliveries").select("slug").eq("slug", slug).maybeSingle();
  const { data: otherBrief } = await service.from("service_briefs").select("id").eq("site_slug", slug).neq("id", briefId).maybeSingle();
  if (otherSite || otherBrief) return actionError("Este endereço já está em uso por outro site.");

  const { error } = await service.from("service_briefs").update({ site_slug: slug, delivery_html: html }).eq("id", briefId);
  if (error) return actionError("Não foi possível salvar o site agora.");
  refresh(briefId);
  return actionSuccess(undefined);
}

/** Guarda as mídias da entrega (até 3 por pedido). */
export async function addDeliveryMediaAction(briefId: string, files: unknown): Promise<ActionResult> {
  if (!idSchema.safeParse(briefId).success) return actionError("Dados inválidos.");
  const parsed = z.array(fileInputSchema).min(1).max(MAX_ENTREGA_MIDIAS).safeParse(files);
  if (!parsed.success) return actionError("Confira os arquivos enviados.");
  if (!(await assertOwner())) return actionError("Acesso restrito ao dono da plataforma.");
  const service = createSupabaseServiceClient();
  const { count } = await service.from("brief_files").select("id", { count: "exact", head: true }).eq("brief_id", briefId).eq("kind", "entrega");
  if ((count ?? 0) + parsed.data.length > MAX_ENTREGA_MIDIAS) return actionError(`Cada pedido recebe no máximo ${MAX_ENTREGA_MIDIAS} mídias de entrega.`);
  // Se o pedido faz parte de um projeto, a entrega registra a versão do briefing usada na produção.
  const { data: project } = await service.from("service_projects").select("id, current_version, production_version").eq("legacy_brief_id", briefId).maybeSingle();
  const { error } = await service.from("brief_files").insert(
    parsed.data.map((f) => ({
      brief_id: briefId, kind: "entrega", url: f.url, media_type: f.mediaType, name: f.name || null,
      project_id: project?.id ?? null, briefing_version: project ? (project.production_version ?? project.current_version) : null,
    }))
  );
  if (error) return actionError("Não foi possível salvar as mídias agora.");
  refresh(briefId);
  return actionSuccess(undefined);
}

export async function removeBriefFileAction(briefId: string, fileId: string): Promise<ActionResult> {
  if (!idSchema.safeParse(briefId).success || !idSchema.safeParse(fileId).success) return actionError("Dados inválidos.");
  if (!(await assertOwner())) return actionError("Acesso restrito ao dono da plataforma.");
  const service = createSupabaseServiceClient();
  const { error } = await service.from("brief_files").delete().eq("id", fileId).eq("brief_id", briefId);
  if (error) return actionError("Não foi possível remover agora.");
  refresh(briefId);
  return actionSuccess(undefined);
}

/** Libera (ou recolhe) a entrega para o cliente ver e compartilhar. */
export async function setBriefReleasedAction(briefId: string, released: boolean): Promise<ActionResult> {
  if (!idSchema.safeParse(briefId).success) return actionError("Dados inválidos.");
  if (!(await assertOwner())) return actionError("Acesso restrito ao dono da plataforma.");
  const service = createSupabaseServiceClient();
  const { data: brief } = await service.from("service_briefs").select("id, kind, site_slug").eq("id", briefId).maybeSingle();
  if (!brief) return actionError("Pedido não encontrado.");
  if (released && brief.kind === "site" && !brief.site_slug) return actionError("Envie o arquivo do site antes de liberar.");
  const patch = released ? { released_at: new Date().toISOString(), status: "concluido" } : { released_at: null };
  const { error } = await service.from("service_briefs").update(patch).eq("id", briefId);
  if (error) return actionError("Não foi possível atualizar agora.");
  refresh(briefId);
  return actionSuccess(undefined);
}

/**
 * Hospedagem dentro da Vecorion (sem Git, sem deploy): sobe os arquivos do
 * site pronto (HTML/CSS/JS/imagens) no pedido; o sistema guarda e serve em
 * /sites/<slug>. Quem sobe: admin da plataforma ou agência AUTORIZADA pelo
 * cliente dono do pedido. Atualizar = subir os arquivos novos (substitui).
 */
export async function uploadSiteFilesAction(
  briefId: string,
  slugInput: string,
  files: { path: string; content: string }[],
): Promise<ActionResult> {
  return salvarArquivosDoSite(briefId, slugInput, files);
}

/** Mesmo upload, mas recebendo o ZIP do site: o sistema descompacta sozinho. */
export async function uploadSiteZipAction(
  briefId: string,
  slugInput: string,
  zipBase64: string,
): Promise<ActionResult> {
  // A Function do Netlify corta requisição acima de ~6 MB: em base64 isso
  // é um ZIP de ~4,4 MB. ZIP maior vai direto do navegador pro Cloudinary
  // (uploadSiteZipFromUrlAction) e o servidor baixa de lá.
  if (typeof zipBase64 !== "string" || zipBase64.length === 0 || zipBase64.length > 5_500_000) {
    return actionError("ZIP grande demais para este caminho. Tente de novo: o envio direto é automático.");
  }
  try {
    const { extrairZipDoSite } = await import("@/lib/sites/zip");
    const resultado = extrairZipDoSite(Buffer.from(zipBase64, "base64"));
    if (!resultado.ok) return actionError(resultado.erro);
    return await salvarArquivosDoSite(briefId, slugInput, resultado.files);
  } catch (err) {
    console.error("[site_files] upload ZIP falhou", err);
    return actionError("Não foi possível salvar o ZIP agora. Tente de novo.");
  }
}

/**
 * ZIP grande: o navegador sobe direto pro Cloudinary (sem passar pela
 * Function do Netlify, que corta ~6 MB) e manda só o link; aqui o
 * servidor baixa, descompacta e salva. Só aceita link do nosso Cloudinary.
 */
export async function uploadSiteZipFromUrlAction(
  briefId: string,
  slugInput: string,
  zipUrl: string,
): Promise<ActionResult> {
  let url: URL;
  try {
    url = new URL(zipUrl);
  } catch {
    return actionError("Link do ZIP inválido. Tente enviar de novo.");
  }
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  if (url.protocol !== "https:" || url.hostname !== "res.cloudinary.com" || !cloud || !url.pathname.startsWith(`/${cloud}/`)) {
    return actionError("Link do ZIP inválido. Tente enviar de novo.");
  }
  let zip: Buffer;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
    if (!res.ok) return actionError("Não foi possível baixar o ZIP enviado. Tente de novo.");
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length === 0 || buf.length > 12_000_000) return actionError("ZIP inválido ou grande demais (máximo 12 MB).");
    zip = buf;
  } catch {
    return actionError("Não foi possível baixar o ZIP enviado. Tente de novo.");
  }
  try {
    const { extrairZipDoSite } = await import("@/lib/sites/zip");
    const resultado = extrairZipDoSite(zip);
    if (!resultado.ok) return actionError(resultado.erro);
    return await salvarArquivosDoSite(briefId, slugInput, resultado.files);
  } catch (err) {
    console.error("[site_files] upload ZIP (Cloudinary) falhou", err);
    return actionError("Não foi possível salvar o ZIP agora. Tente de novo.");
  }
}

async function salvarArquivosDoSite(
  briefId: string,
  slugInput: string,
  files: { path: string; content: string }[],
): Promise<ActionResult> {
  if (!idSchema.safeParse(briefId).success) return actionError("Dados inválidos.");
  const slug = slugInput.trim().toLowerCase();
  const { validarArquivosSite, normalizarCaminhoSite, tipoDoArquivo, dividirConteudoSite } = await import("@/lib/sites/arquivos");
  const { SITE_SLUG_RE } = await import("@/lib/sites/entrega");
  if (slug.length < 3 || slug.length > 60 || !SITE_SLUG_RE.test(slug)) {
    return actionError("Endereço inválido: use letras minúsculas, números e hífen (3 a 60).");
  }
  const invalido = validarArquivosSite(files);
  if (invalido) return actionError(invalido);

  const service = createSupabaseServiceClient();
  const { data: brief } = await service
    .from("service_briefs")
    .select("id, kind, user_id")
    .eq("id", briefId)
    .maybeSingle();
  if (!brief) return actionError("Pedido não encontrado.");
  if (brief.kind !== "site") return actionError("Só pedidos de site recebem arquivos de site.");

  if (!(await assertOwner())) {
    // Agência só sobe site de cliente da carteira dela COM autorização dele.
    const { getActivePartner } = await import("@/lib/partners/access");
    const partner = await getActivePartner().catch(() => null);
    if (!partner || !brief.user_id) return actionError("Acesso restrito à plataforma ou à agência autorizada pelo cliente.");
    const { data: vinculo } = await service
      .from("partner_clients")
      .select("id")
      .eq("partner_id", partner.id)
      .eq("client_user_id", brief.user_id)
      .eq("status", "autorizado")
      .maybeSingle();
    if (!vinculo) return actionError("O cliente ainda não permitiu a agência gerenciar os negócios dele.");
  }

  const { data: otherSite } = await service.from("site_deliveries").select("slug").eq("slug", slug).maybeSingle();
  const { data: otherBrief } = await service.from("service_briefs").select("id").eq("site_slug", slug).neq("id", briefId).maybeSingle();
  if (otherSite || otherBrief) return actionError("Este endereço já está em uso por outro site.");

  // Binário grande (mp4) em base64 numa linha só = payload gigante pro
  // PostgREST e o salvamento falha; dividirConteudoSite quebra em pedaços
  // de 400 mil caracteres (path#001, #002...), remontados ao servir.
  const rows = files.flatMap((f) => {
    const path = normalizarCaminhoSite(f.path)!;
    const tipo = tipoDoArquivo(path)!;
    const size = tipo.base64 ? Math.floor((f.content.length * 3) / 4) : new TextEncoder().encode(f.content).length;
    return dividirConteudoSite(path, f.content).map((parte) => ({
      brief_id: briefId,
      path: parte.path,
      content_type: tipo.contentType,
      content: parte.content,
      is_base64: tipo.base64,
      size_bytes: size,
      updated_at: new Date().toISOString(),
    }));
  });
  // Upsert um por vez, SEM apagar antes: se algo falhar no meio, o site
  // antigo continua no ar. Linhas velhas que não vieram no conjunto novo
  // são apagadas só depois que tudo salvou.
  const { data: existentes, error: listError } = await service
    .from("site_files")
    .select("path")
    .eq("brief_id", briefId);
  if (listError) {
    console.error("[site_files] listar falhou", listError.code, listError.message);
    return actionError(`Não foi possível salvar os arquivos (código ${listError.code ?? "desconhecido"}). Tente de novo.`);
  }
  // Upserts em lotes paralelos: um por vez, 20 arquivos estourava o
  // tempo da Function e o cliente só via "Minified React error #441".
  for (let i = 0; i < rows.length; i += 4) {
    const lote = rows.slice(i, i + 4);
    const resultados = await Promise.all(
      lote.map(async (row) => ({ row, ...(await service.from("site_files").upsert(row, { onConflict: "brief_id,path" })) })),
    );
    const falhou = resultados.find((r) => r.error);
    if (falhou?.error) {
      console.error("[site_files] upsert falhou", falhou.row.path, falhou.error.code, falhou.error.message);
      return actionError(`Não foi possível salvar ${falhou.row.path.split("#")[0]} (código ${falhou.error.code ?? "desconhecido"}). Tente de novo.`);
    }
  }
  const novos = new Set(rows.map((r) => r.path));
  const velhos = (existentes ?? []).map((r) => r.path).filter((p) => !novos.has(p));
  if (velhos.length > 0) {
    const { error: delError } = await service
      .from("site_files")
      .delete()
      .eq("brief_id", briefId)
      .in("path", velhos);
    // Site novo já salvo; linha velha sobrando não derruba o salvamento.
    if (delError) console.error("[site_files] apagar velhos falhou", delError.code, delError.message);
  }
  const index = files.find((f) => normalizarCaminhoSite(f.path) === "index.html");
  const { error: briefError } = await service
    .from("service_briefs")
    .update({ site_slug: slug, delivery_html: index?.content ?? null })
    .eq("id", briefId);
  if (briefError) {
    console.error("[site_files] atualizar pedido falhou", briefError.code, briefError.message);
    return actionError("Arquivos salvos, mas não foi possível vincular o endereço. Tente de novo.");
  }
  refresh(briefId);
  return actionSuccess(undefined);
}
