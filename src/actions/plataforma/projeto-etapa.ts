"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePlatformAdmin } from "@/lib/platform";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { ActionResult, actionSuccess, actionError } from "@/lib/action-result";

const STAGES = ["briefing", "producao", "aprovacao", "publicado", "encerrado"] as const;

/**
 * Muda a etapa do projeto. Ao entrar em produção, a versão do briefing daquele momento fica registrada:
 * mudanças posteriores no briefing não alteram o que já começou a ser produzido.
 */
export async function setProjectStageAction(projectId: string, stage: string): Promise<ActionResult> {
  try {
    await requirePlatformAdmin();
  } catch {
    return actionError("Acesso restrito ao dono da plataforma.");
  }
  if (!z.string().uuid().safeParse(projectId).success || !STAGES.includes(stage as (typeof STAGES)[number])) return actionError("Dados inválidos.");
  const service = createSupabaseServiceClient();
  const { data: project } = await service.from("service_projects").select("id, current_version, production_version, legacy_brief_id").eq("id", projectId).maybeSingle();
  if (!project) return actionError("Projeto não encontrado.");
  const patch: Record<string, unknown> = { status: stage, updated_at: new Date().toISOString() };
  if (stage === "producao" && !project.production_version) patch.production_version = project.current_version;
  const { error } = await service.from("service_projects").update(patch).eq("id", projectId);
  if (error) return actionError("Não foi possível atualizar a etapa agora.");
  // Card do cliente e painel mostram o mesmo status: "pronto/publicado" libera
  // a entrega no card; voltar para análise/produção recolhe até ficar pronto.
  if (project.legacy_brief_id && stage !== "encerrado") {
    await service
      .from("service_briefs")
      .update(
        stage === "publicado" || stage === "aprovacao"
          ? { released_at: new Date().toISOString(), status: stage === "publicado" ? "concluido" : "em_atendimento" }
          : { released_at: null, status: stage === "briefing" ? "novo" : "em_atendimento" }
      )
      .eq("id", project.legacy_brief_id);
  }
  revalidatePath("/plataforma/briefings", "layout");
  revalidatePath("/conta", "layout");
  return actionSuccess(undefined);
}
