"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePlatformAdmin } from "@/lib/platform";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { ActionResult, actionSuccess, actionError } from "@/lib/action-result";

/**
 * Registros da Etapa 3 no painel de briefings: preço configurável de
 * robô/curso, calendário de publicação (redes sociais), acessos autorizados
 * (sem senha, nunca) e estado honesto do robô.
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

async function projectOwner(projectId: string): Promise<string | null> {
  const service = createSupabaseServiceClient();
  const { data } = await service.from("service_projects").select("user_id").eq("id", projectId).maybeSingle();
  return data?.user_id ?? null;
}

/**
 * Define (ou limpa) o preço mensal configurável de robô/curso.
 * Vazio = "valor a definir": páginas mostram isso e nada é cobrado.
 */
export async function setServicePriceAction(kind: string, amountCents: number | null): Promise<ActionResult> {
  if (kind !== "robo" && kind !== "curso" && kind !== "restaurante") return actionError("Serviço inválido.");
  if (amountCents !== null && (!Number.isInteger(amountCents) || amountCents <= 0 || amountCents > 10_000_000)) {
    return actionError("Informe um valor mensal válido ou deixe vazio para “valor a definir”.");
  }
  if (!(await assertOwner())) return actionError("Acesso restrito ao dono da plataforma.");
  const service = createSupabaseServiceClient();
  const { error } = await service
    .from("platform_service_prices")
    .upsert(
      { service_kind: kind, monthly_amount_cents: amountCents, updated_at: new Date().toISOString() },
      { onConflict: "service_kind" }
    );
  if (error) return actionError("Não foi possível salvar o preço (migration 039 aplicada?).");
  refresh();
  return actionSuccess(undefined);
}

const calendarSchema = z.object({
  scheduledFor: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data."),
  itemType: z.enum(["story", "post", "reel", "outro"]),
  channel: z.string().trim().max(60).optional().default(""),
  title: z.string().trim().min(2, "Informe o título/tema.").max(160),
  status: z.enum(["planejado", "agendado", "publicado"]).default("planejado"),
});

/** Acrescenta um item ao calendário de publicação do cliente (redes sociais). */
export async function addCalendarItemAction(projectId: string, input: unknown): Promise<ActionResult> {
  if (!idSchema.safeParse(projectId).success) return actionError("Dados inválidos.");
  const parsed = calendarSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0]?.message ?? "Confira os dados.");
  if (!(await assertOwner())) return actionError("Acesso restrito ao dono da plataforma.");
  const userId = await projectOwner(projectId);
  if (!userId) return actionError("Projeto não encontrado.");
  const service = createSupabaseServiceClient();
  const { error } = await service.from("service_calendar_items").insert({
    project_id: projectId,
    user_id: userId,
    scheduled_for: parsed.data.scheduledFor,
    item_type: parsed.data.itemType,
    channel: parsed.data.channel || null,
    title: parsed.data.title,
    status: parsed.data.status,
  });
  if (error) return actionError("Não foi possível salvar no calendário (migration 039 aplicada?).");
  refresh();
  return actionSuccess(undefined);
}

export async function setCalendarItemStatusAction(itemId: string, status: string): Promise<ActionResult> {
  if (!idSchema.safeParse(itemId).success) return actionError("Dados inválidos.");
  if (!["planejado", "agendado", "publicado"].includes(status)) return actionError("Estado inválido.");
  if (!(await assertOwner())) return actionError("Acesso restrito ao dono da plataforma.");
  const service = createSupabaseServiceClient();
  const { error } = await service
    .from("service_calendar_items")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", itemId);
  if (error) return actionError("Não foi possível atualizar agora.");
  refresh();
  return actionSuccess(undefined);
}

const accessSchema = z.object({
  provider: z.enum(["meta_business", "youtube", "google_maps", "google_ads", "meta_ads", "instagram", "whatsapp"]),
  accountLabel: z.string().trim().min(2, "Informe a conta/perfil.").max(160),
  accessRole: z.string().trim().max(60).optional().default(""),
  status: z.enum(["pendente", "autorizado", "revogado"]).default("pendente"),
  note: z.string().trim().max(300).optional().default(""),
});

/**
 * Registra um acesso autorizado pelo dono (gerente/editor/gestor nas
 * ferramentas oficiais). Não existe campo de senha — de propósito.
 */
export async function addAccessRecordAction(projectId: string, input: unknown): Promise<ActionResult> {
  if (!idSchema.safeParse(projectId).success) return actionError("Dados inválidos.");
  const parsed = accessSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0]?.message ?? "Confira os dados.");
  if (!(await assertOwner())) return actionError("Acesso restrito ao dono da plataforma.");
  const userId = await projectOwner(projectId);
  if (!userId) return actionError("Projeto não encontrado.");
  const service = createSupabaseServiceClient();
  const { error } = await service.from("service_access_records").insert({
    project_id: projectId,
    user_id: userId,
    provider: parsed.data.provider,
    account_label: parsed.data.accountLabel,
    access_role: parsed.data.accessRole || null,
    status: parsed.data.status,
    note: parsed.data.note || null,
  });
  if (error) return actionError("Não foi possível registrar o acesso (migration 039 aplicada?).");
  refresh();
  return actionSuccess(undefined);
}

export async function setAccessRecordStatusAction(recordId: string, status: string): Promise<ActionResult> {
  if (!idSchema.safeParse(recordId).success) return actionError("Dados inválidos.");
  if (!["pendente", "autorizado", "revogado"].includes(status)) return actionError("Estado inválido.");
  if (!(await assertOwner())) return actionError("Acesso restrito ao dono da plataforma.");
  const service = createSupabaseServiceClient();
  const { error } = await service
    .from("service_access_records")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", recordId);
  if (error) return actionError("Não foi possível atualizar agora.");
  refresh();
  return actionSuccess(undefined);
}

const ROBO_ESTADOS = ["nao_configurado", "configurado", "conectado", "testado"] as const;

/**
 * Estado honesto do robô. "Testado" exige o registro do teste real
 * (o que foi testado); sem isso, nunca aparece como funcionando.
 */
export async function setRobotStateAction(
  projectId: string,
  estado: string,
  intervaloMinutos: number | null,
  notaTeste: string
): Promise<ActionResult> {
  if (!idSchema.safeParse(projectId).success) return actionError("Dados inválidos.");
  if (!ROBO_ESTADOS.includes(estado as (typeof ROBO_ESTADOS)[number])) return actionError("Estado inválido.");
  if (intervaloMinutos !== null && (!Number.isInteger(intervaloMinutos) || intervaloMinutos < 1 || intervaloMinutos > 10080)) {
    return actionError("Intervalo por pessoa inválido (em minutos).");
  }
  const nota = notaTeste.trim().slice(0, 500);
  if (estado === "testado" && nota.length < 5) {
    return actionError("Para marcar “testado”, registre o teste real feito (ex.: comentário de teste disparou o direct).");
  }
  if (!(await assertOwner())) return actionError("Acesso restrito ao dono da plataforma.");
  const service = createSupabaseServiceClient();
  const { data: project } = await service.from("service_projects").select("id, kind").eq("id", projectId).maybeSingle();
  if (!project || project.kind !== "robo") return actionError("Projeto do robô não encontrado.");
  const { error } = await service
    .from("service_projects")
    .update({
      robot_state: estado,
      robot_interval_minutes: intervaloMinutos,
      robot_tested_at: estado === "testado" ? new Date().toISOString() : null,
      robot_test_note: estado === "testado" ? nota : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", projectId);
  if (error) return actionError("Não foi possível salvar o estado do robô (migration 039 aplicada?).");
  refresh();
  return actionSuccess(undefined);
}
