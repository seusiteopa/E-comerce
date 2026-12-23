"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getActivePartner } from "@/lib/partners/access";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { ActionResult, actionSuccess, actionError } from "@/lib/action-result";

/**
 * Serviços dos clientes da carteira (Etapa 6): a agência só mexe em projeto
 * de cliente dela COM autorização registrada — calendário de redes sociais
 * e registro de acessos autorizados (sem senha, como no restante do
 * sistema). Cliente fora da carteira ou sem autorização = sem acesso.
 */

async function projetoDaCarteira(projectId: string): Promise<{ userId: string } | null> {
  const partner = await getActivePartner();
  if (!partner) return null;
  const service = createSupabaseServiceClient();
  const { data: project } = await service
    .from("service_projects")
    .select("id, user_id")
    .eq("id", projectId)
    .maybeSingle();
  if (!project) return null;
  const { data: vinculo } = await service
    .from("partner_clients")
    .select("id")
    .eq("partner_id", partner.id)
    .eq("client_user_id", project.user_id)
    .eq("status", "autorizado")
    .maybeSingle();
  return vinculo ? { userId: project.user_id } : null;
}

const calendarioSchema = z.object({
  projectId: z.string().uuid(),
  scheduledFor: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data."),
  itemType: z.enum(["story", "post", "reel", "outro"]),
  title: z.string().trim().min(2, "Informe o título.").max(160),
});

/** Agência agenda um item no calendário de redes sociais do cliente da carteira. */
export async function addCalendarItemAsPartnerAction(input: unknown): Promise<ActionResult> {
  const parsed = calendarioSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0]?.message ?? "Confira os dados.");
  const projeto = await projetoDaCarteira(parsed.data.projectId);
  if (!projeto) return actionError("Este serviço não está na sua carteira autorizada.");

  const service = createSupabaseServiceClient();
  const { error } = await service.from("service_calendar_items").insert({
    project_id: parsed.data.projectId,
    user_id: projeto.userId,
    scheduled_for: parsed.data.scheduledFor,
    item_type: parsed.data.itemType,
    title: parsed.data.title,
    status: "planejado",
  });
  if (error) return actionError("Não foi possível agendar agora.");
  revalidatePath("/parceiro");
  revalidatePath("/conta/redes-sociais");
  return actionSuccess(undefined);
}

const acessoSchema = z.object({
  projectId: z.string().uuid(),
  provider: z.enum([
    "meta_business",
    "youtube",
    "google_maps",
    "google_ads",
    "meta_ads",
    "instagram",
    "whatsapp",
  ]),
  accountLabel: z.string().trim().min(2, "Informe a conta.").max(160),
  accessRole: z.string().trim().max(60).optional().default(""),
});

/** Agência registra um acesso autorizado pelo cliente (nunca senha). */
export async function addAccessRecordAsPartnerAction(input: unknown): Promise<ActionResult> {
  const parsed = acessoSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0]?.message ?? "Confira os dados.");
  const projeto = await projetoDaCarteira(parsed.data.projectId);
  if (!projeto) return actionError("Este serviço não está na sua carteira autorizada.");

  const service = createSupabaseServiceClient();
  const { error } = await service.from("service_access_records").insert({
    project_id: parsed.data.projectId,
    user_id: projeto.userId,
    provider: parsed.data.provider,
    account_label: parsed.data.accountLabel,
    access_role: parsed.data.accessRole || null,
    status: "pendente",
    note: "Registrado pela agência da carteira.",
  });
  if (error) return actionError("Não foi possível registrar agora.");
  revalidatePath("/parceiro");
  return actionSuccess(undefined);
}
