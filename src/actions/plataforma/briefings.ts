"use server";

import { requirePlatformAdmin } from "@/lib/platform";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { ActionResult, actionSuccess, actionError } from "@/lib/action-result";
import { BRIEF_STATUS, type BriefStatus } from "@/lib/briefing/schema";

/** Muda a situação de um pedido de serviço. Só a plataforma faz isso. */
export async function updateBriefStatusAction(id: string, status: BriefStatus): Promise<ActionResult> {
  try {
    await requirePlatformAdmin();
  } catch {
    return actionError("Acesso restrito à plataforma.");
  }
  if (!BRIEF_STATUS.includes(status)) return actionError("Situação inválida.");
  const service = createSupabaseServiceClient();
  const { error } = await service.from("service_briefs").update({ status }).eq("id", id);
  if (error) return actionError("Não foi possível atualizar agora.");
  return actionSuccess(undefined);
}

/** Lança manualmente um pedido já existente (site feito fora do sistema).
 * Não cria conta do cliente nem marca pagamento: cobrança por fora. */
export async function lancarPedidoExistenteAction(input: {
  name: string; whatsapp: string; email?: string; business?: string; siteUrl: string;
}): Promise<ActionResult> {
  try { await requirePlatformAdmin(); } catch { return actionError("Acesso restrito à plataforma."); }
  const name = input.name.trim();
  const whatsapp = input.whatsapp.replace(/\D/g, "");
  const siteUrl = input.siteUrl.trim();
  if (name.length < 2) return actionError("Informe o nome do cliente.");
  if (whatsapp.length < 10 || whatsapp.length > 15) return actionError("Informe o WhatsApp com DDD.");
  if (!/^https?:\/\//.test(siteUrl)) return actionError("Informe o link do site começando com https://");
  const service = createSupabaseServiceClient();
  const { error } = await service.from("service_briefs").insert({
    kind: "site", name, whatsapp: whatsapp.length <= 11 ? `55${whatsapp}` : whatsapp,
    email: input.email?.trim() || null, business: input.business?.trim() || name,
    description: `Site já feito e entregue, cadastrado pela plataforma. Site no ar: ${siteUrl} . Cobrança combinada por fora do sistema.`,
    references_text: siteUrl, status: "concluido",
  });
  if (error) return actionError("Não foi possível cadastrar agora.");
  return actionSuccess(undefined);
}
