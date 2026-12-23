"use server";

import { revalidatePath } from "next/cache";
import { requireAuthenticatedProfile } from "@/lib/auth";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { ActionResult, actionSuccess, actionError } from "@/lib/action-result";
import { sincronizarAcessoAgenciaCliente } from "@/lib/partners/carteira";

/**
 * Autorização registrada do cliente para a agência da carteira dele
 * (Etapa 6). A conta continua sendo do cliente: ele autoriza, pode revogar
 * quando quiser e a agência perde o acesso às lojas na hora.
 */

async function mudarAutorizacao(autorizar: boolean): Promise<ActionResult> {
  let profile;
  try {
    profile = await requireAuthenticatedProfile();
  } catch {
    return actionError("Faça login para continuar.");
  }
  const service = createSupabaseServiceClient();
  const { data: vinculo, error } = await service
    .from("partner_clients")
    .select("id, status, partner_id")
    .eq("client_user_id", profile.id)
    .maybeSingle();
  if (error || !vinculo) {
    return actionError("Nenhuma agência vinculada à sua conta no momento.");
  }
  const now = new Date().toISOString();
  const { error: updateError } = await service
    .from("partner_clients")
    .update(
      autorizar
        ? { status: "autorizado", authorized_at: now, revoked_at: null, updated_at: now }
        : { status: "revogado", revoked_at: now, updated_at: now },
    )
    .eq("id", vinculo.id);
  if (updateError) return actionError("Não foi possível salvar agora. Tente novamente.");
  // Registro completo da autorização/revogação (migration 044; tolerante se pendente).
  await service
    .from("partner_authorization_log")
    .insert({ partner_id: vinculo.partner_id, client_user_id: profile.id, action: autorizar ? "autorizou" : "revogou" })
    .then(
      () => undefined,
      () => undefined,
    );
  await sincronizarAcessoAgenciaCliente(profile.id);
  revalidatePath("/conta/agencia");
  revalidatePath("/parceiro");
  revalidatePath("/plataforma/parceiros");
  return actionSuccess(undefined);
}

export async function autorizarAgenciaAction(): Promise<ActionResult> {
  return mudarAutorizacao(true);
}

export async function revogarAgenciaAction(): Promise<ActionResult> {
  return mudarAutorizacao(false);
}
