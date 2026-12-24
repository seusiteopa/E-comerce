"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentStore } from "@/lib/store/current";
import { requireAdminProfile, ForbiddenError, UnauthorizedError } from "@/lib/auth";
import { orderStatusUpdateSchema, orderTrackingUpdateSchema } from "@/lib/validation/admin-schemas";
import { ActionResult, actionSuccess, actionError } from "@/lib/action-result";
import { logger } from "@/lib/logger";

async function guardAdmin() {
  try {
    return await requireAdminProfile();
  } catch (error) {
    if (error instanceof UnauthorizedError || error instanceof ForbiddenError) throw error;
    throw new ForbiddenError();
  }
}

/**
 * Atualização manual de status pelo admin — usada, por exemplo, para
 * marcar "enviado" após despachar um produto físico. A transição
 * "aguardando_pagamento" → "pago" normalmente acontece via webhook
 * (Etapa 10), não por esta action, mas o admin pode corrigir manualmente
 * em caso de divergência.
 */
export async function updateOrderStatusAction(input: unknown): Promise<ActionResult> {
  try {
    await guardAdmin();
  } catch {
    return actionError("Acesso restrito ao painel administrativo.");
  }

  const parsed = orderStatusUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("Dados inválidos para atualização de status.");
  }

  const supabase = await createSupabaseServerClient();
  const { id: storeId } = await getCurrentStore();
  const now = new Date().toISOString();
  const patch: Record<string, string> = { status: parsed.data.status, updated_at: now };
  // Datas de envio/entrega acompanham o status, para o comprador ver na conta da loja.
  if (parsed.data.status === "enviado") patch.shipped_at = now;
  if (parsed.data.status === "entregue") patch.delivered_at = now;
  let { error } = await supabase
    .from("orders")
    .update(patch)
    .eq("id", parsed.data.orderId)
    .eq("store_id", storeId);
  if (error && (patch.shipped_at || patch.delivered_at)) {
    // Migration 048 ainda não aplicada: atualiza só o status, como antes.
    ({ error } = await supabase
      .from("orders")
      .update({ status: parsed.data.status, updated_at: now })
      .eq("id", parsed.data.orderId)
      .eq("store_id", storeId));
  }

  if (error) {
    logger.error("Erro ao atualizar status do pedido", { orderId: parsed.data.orderId, error: error.message });
    return actionError("Não foi possível atualizar o status do pedido.");
  }

  revalidatePath("/admin/pedidos");
  revalidatePath(`/admin/pedidos/${parsed.data.orderId}`);
  return actionSuccess(undefined);
}

/** Loja informa código de rastreio/transportadora; comprador vê na conta desta loja. */
export async function updateOrderTrackingAction(input: unknown): Promise<ActionResult> {
  try {
    await guardAdmin();
  } catch {
    return actionError("Acesso restrito ao painel administrativo.");
  }
  const parsed = orderTrackingUpdateSchema.safeParse(input);
  if (!parsed.success) return actionError("Dados inválidos para o rastreio.");

  const supabase = await createSupabaseServerClient();
  const { id: storeId } = await getCurrentStore();
  const trackingCode = parsed.data.trackingCode || null;
  const { error } = await supabase
    .from("orders")
    .update({
      tracking_code: trackingCode,
      carrier: parsed.data.carrier || null,
      ...(trackingCode ? { shipped_at: new Date().toISOString() } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.orderId)
    .eq("store_id", storeId);
  if (error) {
    logger.error("Erro ao salvar rastreio do pedido", { orderId: parsed.data.orderId, error: error.message });
    return actionError("Não foi possível salvar o rastreio. A migration 048 já foi aplicada?");
  }
  revalidatePath("/admin/pedidos");
  return actionSuccess(undefined);
}
