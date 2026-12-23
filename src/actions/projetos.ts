"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAuthenticatedProfile, UnauthorizedError } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { rateLimit, TOO_MANY_MESSAGE } from "@/lib/security/rate-limit";
import { ActionResult, actionSuccess, actionError } from "@/lib/action-result";
import { logger } from "@/lib/logger";
import { notifyPlatformOwner } from "@/lib/push/send";
import { normalizeWhatsapp } from "@/lib/briefing/schema";
import { isCloudinaryUrl } from "@/lib/briefing/arquivos";
import {
  PROJECT_KINDS, PROJECT_LABEL, briefingSchemaFor, describeBriefing, summarizeChanges,
  type BriefingData, type ProjectKind,
} from "@/lib/projetos/formularios";

const MAX_FILES = 10;

const fileSchema = z.object({
  url: z.string().url().max(600).refine(isCloudinaryUrl, "Endereço de arquivo inválido."),
  mediaType: z.enum(["imagem", "video", "arquivo"]),
  name: z.string().trim().max(160).optional().default(""),
  tag: z.enum(["logotipo", "referencia", "material"]),
});
const filesSchema = z.array(fileSchema).max(MAX_FILES).default([]);
const kindSchema = z.enum(PROJECT_KINDS as [ProjectKind, ...ProjectKind[]]);

function toBriefingData(parsed: Record<string, unknown>): BriefingData {
  const out: BriefingData = {};
  for (const [k, v] of Object.entries(parsed)) out[k] = Array.isArray(v) ? (v as string[]) : String(v ?? "");
  out.whatsapp = normalizeWhatsapp(String(out.whatsapp ?? ""));
  return out;
}

/** Cria o projeto, o briefing permanente (versão 1) e registra o pedido para a equipe. */
export async function createProjectAction(input: { kind: string; data: unknown; files?: unknown }): Promise<ActionResult<{ projectId: string }>> {
  const kind = kindSchema.safeParse(input.kind);
  if (!kind.success) return actionError("Serviço inválido.");
  const parsed = briefingSchemaFor(kind.data).safeParse(input.data);
  if (!parsed.success) return actionError(parsed.error.issues[0]?.message ?? "Confira os campos do briefing.");
  const files = filesSchema.safeParse(input.files ?? []);
  if (!files.success) return actionError("Confira os arquivos enviados.");

  let profile;
  try {
    profile = await requireAuthenticatedProfile();
  } catch (error) {
    if (error instanceof UnauthorizedError) return actionError("Entre na sua conta para enviar o pedido.");
    throw error;
  }
  if (!(await rateLimit("projeto", 5, 60 * 60))) return actionError(TOO_MANY_MESSAGE);

  const data = toBriefingData(parsed.data as Record<string, unknown>);
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const service = createSupabaseServiceClient();
  const title = String(data.empresa).slice(0, 120);

  // Registro do pedido no formato que a equipe já usa (entrega, liberação e avisos continuam funcionando).
  const { data: legacy, error: legacyError } = await service
    .from("service_briefs")
    .insert({
      user_id: profile.id,
      kind,
      name: (profile.full_name ?? "").trim().length >= 2 ? profile.full_name : title,
      whatsapp: data.whatsapp,
      email: user?.email ?? null,
      business: title,
      description: describeBriefing(kind.data, data),
      references_text: String(data.referencias ?? "") || null,
    })
    .select("id")
    .single();
  if (legacyError || !legacy) {
    logger.error("Erro ao registrar pedido do projeto", { error: legacyError?.message });
    return actionError("Não foi possível enviar o pedido agora. Tente novamente.");
  }

  const { data: project, error: projectError } = await service
    .from("service_projects")
    .insert({ user_id: profile.id, kind, title, legacy_brief_id: legacy.id })
    .select("id")
    .single();
  const versionError = project
    ? (await service.from("briefing_versions").insert({ project_id: project.id, version: 1, data, summary: "Versão inicial", created_by: profile.id })).error
    : null;
  if (projectError || !project || versionError) {
    logger.error("Erro ao criar projeto", { error: projectError?.message ?? versionError?.message });
    await service.from("service_briefs").delete().eq("id", legacy.id); // desfaz o registro, nada fica pela metade
    return actionError("Não foi possível criar o projeto agora. Tente novamente.");
  }

  if (files.data.length > 0) {
    const { error: filesError } = await service.from("brief_files").insert(
      files.data.map((f) => ({ brief_id: legacy.id, project_id: project.id, kind: "referencia", url: f.url, media_type: f.mediaType, name: f.name || null, tag: f.tag, briefing_version: 1 }))
    );
    if (filesError) logger.warn("Projeto criado, mas os arquivos não foram salvos", { error: filesError.message });
  }

  // Assinatura da contratação: nasce aguardando o Pix do 1º mês com 90% OFF
  // (gestão = 20% do investimento do briefing; robô/curso só com preço
  // configurado no painel). Imagens/vídeos são pacote fechado, sem assinatura.
  const { ensureServiceSubscription } = await import("@/lib/billing/servico-pagamento");
  await ensureServiceSubscription({ userId: profile.id, projectId: project.id, kind: kind.data, payerEmail: user?.email ?? null, briefingData: data as Record<string, unknown> }).catch(() => null);

  await notifyPlatformOwner({ title: "Novo pedido de serviço", body: `${PROJECT_LABEL[kind.data]} de ${title}`, url: `/plataforma/briefings/${legacy.id}` });
  const { recordPlatformEvent } = await import("@/lib/analytics/record");
  await recordPlatformEvent({ event: "briefing", userId: profile.id, projectId: project.id, metadata: { kind: kind.data } });
  await recordPlatformEvent({ event: "criacao", userId: profile.id, projectId: project.id, metadata: { kind: kind.data } });
  revalidatePath("/conta", "layout");
  return actionSuccess({ projectId: project.id });
}

/**
 * Edita o briefing permanente: nunca altera a versão antiga, sempre cria uma nova.
 * Produções já iniciadas continuam ligadas à versão em que começaram.
 */
export async function updateBriefingAction(projectId: string, data: unknown, files?: unknown): Promise<ActionResult<{ version: number }>> {
  if (!z.string().uuid().safeParse(projectId).success) return actionError("Dados inválidos.");
  let profile;
  try {
    profile = await requireAuthenticatedProfile();
  } catch {
    return actionError("Entre na sua conta para continuar.");
  }
  const service = createSupabaseServiceClient();
  const { data: project } = await service
    .from("service_projects")
    .select("id, user_id, kind, status, current_version, legacy_brief_id")
    .eq("id", projectId)
    .maybeSingle();
  if (!project || project.user_id !== profile.id) return actionError("Projeto não encontrado.");
  if (project.status === "encerrado") return actionError("Este projeto está encerrado.");
  const kind = project.kind as ProjectKind;

  const parsed = briefingSchemaFor(kind).safeParse(data);
  if (!parsed.success) return actionError(parsed.error.issues[0]?.message ?? "Confira os campos do briefing.");
  const parsedFiles = filesSchema.safeParse(files ?? []);
  if (!parsedFiles.success) return actionError("Confira os arquivos enviados.");
  const next = toBriefingData(parsed.data as Record<string, unknown>);

  const { data: current } = await service.from("briefing_versions").select("data").eq("project_id", projectId).eq("version", project.current_version).maybeSingle();
  const prev = (current?.data ?? {}) as BriefingData;
  const changes = summarizeChanges(kind, prev, next);
  if (!changes && parsedFiles.data.length === 0) return actionError("Nenhuma alteração para salvar.");

  const version = project.current_version + 1;
  const note = [changes, parsedFiles.data.length > 0 ? `${parsedFiles.data.length} arquivo(s) novo(s)` : ""].filter(Boolean).join(" · ");
  const { error: insertError } = await service
    .from("briefing_versions")
    .insert({ project_id: projectId, version, data: next, summary: note.slice(0, 300), created_by: profile.id });
  if (insertError) {
    // Chave única (project_id, version): duas edições ao mesmo tempo não se sobrepõem.
    return actionError(insertError.code === "23505" ? "O briefing foi alterado em outra tela. Atualize a página e tente de novo." : "Não foi possível salvar agora.");
  }
  await service.from("service_projects").update({ current_version: version, title: String(next.empresa).slice(0, 120), updated_at: new Date().toISOString() }).eq("id", projectId);

  if (project.legacy_brief_id) {
    await service
      .from("service_briefs")
      .update({ whatsapp: next.whatsapp as string, business: String(next.empresa).slice(0, 120), description: describeBriefing(kind, next), references_text: String(next.referencias ?? "") || null })
      .eq("id", project.legacy_brief_id);
    if (parsedFiles.data.length > 0) {
      await service.from("brief_files").insert(
        parsedFiles.data.map((f) => ({ brief_id: project.legacy_brief_id, project_id: projectId, kind: "referencia", url: f.url, media_type: f.mediaType, name: f.name || null, tag: f.tag, briefing_version: version }))
      );
    }
  }
  revalidatePath("/conta", "layout");
  return actionSuccess({ version });
}
