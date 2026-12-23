"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePlatformAdmin } from "@/lib/platform";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { ActionResult, actionSuccess, actionError } from "@/lib/action-result";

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
}

const idSchema = z.string().uuid();

/** Fecha o valor do pacote de imagens/vídeos (o cliente aprova e paga no card). */
export async function setPackageQuoteAction(projectId: string, amountCents: number, note: string): Promise<ActionResult> {
  if (!idSchema.safeParse(projectId).success) return actionError("Dados inválidos.");
  if (!Number.isInteger(amountCents) || amountCents <= 0 || amountCents > 10_000_000) {
    return actionError("Informe um valor válido para o pacote.");
  }
  if (!(await assertOwner())) return actionError("Acesso restrito ao dono da plataforma.");
  const service = createSupabaseServiceClient();
  const { data: project } = await service.from("service_projects").select("id, kind").eq("id", projectId).maybeSingle();
  if (!project) return actionError("Projeto não encontrado.");
  if (project.kind !== "imagens" && project.kind !== "videos") {
    return actionError("Orçamento de pacote vale só para imagens e vídeos.");
  }
  const { error } = await service
    .from("service_projects")
    .update({ package_amount_cents: amountCents, quote_note: note.trim().slice(0, 300) || null, updated_at: new Date().toISOString() })
    .eq("id", projectId);
  if (error) return actionError("Não foi possível salvar o orçamento agora.");
  refresh();
  return actionSuccess(undefined);
}

/** Registra a entrega no card do cliente: link, ícone/OG e observação. */
export async function setDeliveryInfoAction(
  projectId: string,
  input: { deliveryUrl: string; ogImageUrl: string; note: string }
): Promise<ActionResult> {
  if (!idSchema.safeParse(projectId).success) return actionError("Dados inválidos.");
  const url = input.deliveryUrl.trim();
  const og = input.ogImageUrl.trim();
  const isHttp = (v: string) => v === "" || /^https?:\/\/[^\s]+$/.test(v) || v.startsWith("/");
  if (!isHttp(url) || url.length > 600) return actionError("Informe um link de entrega válido.");
  if (!isHttp(og) || og.length > 600) return actionError("Informe um endereço de ícone/OG válido.");
  if (!(await assertOwner())) return actionError("Acesso restrito ao dono da plataforma.");
  const service = createSupabaseServiceClient();
  const { error } = await service
    .from("service_projects")
    .update({
      delivery_url: url || null,
      delivery_og_image_url: og || null,
      delivery_note: input.note.trim().slice(0, 1000) || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", projectId);
  if (error) return actionError("Não foi possível salvar a entrega agora.");
  refresh();
  return actionSuccess(undefined);
}

const PIX_STATUSES = ["pendente_configuracao", "aguardando_autorizacao", "autorizado", "recusado", "cancelado"] as const;

/**
 * Atualiza o estado da autorização do Pix Automático quando o provedor
 * confirmar/recusar. "Autorizado" só com confirmação real do provedor.
 */
export async function setPixAutomaticoStatusAction(subscriptionId: string, status: string): Promise<ActionResult> {
  if (!idSchema.safeParse(subscriptionId).success) return actionError("Dados inválidos.");
  if (!PIX_STATUSES.includes(status as (typeof PIX_STATUSES)[number])) return actionError("Estado inválido.");
  if (!(await assertOwner())) return actionError("Acesso restrito ao dono da plataforma.");
  const service = createSupabaseServiceClient();
  const { error } = await service
    .from("service_subscriptions")
    .update({ pix_automatico_status: status, updated_at: new Date().toISOString() })
    .eq("id", subscriptionId);
  if (error) return actionError("Não foi possível atualizar agora.");
  refresh();
  return actionSuccess(undefined);
}
