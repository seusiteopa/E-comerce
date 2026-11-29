"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePlatformAdmin } from "@/lib/platform";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { ActionResult, actionSuccess, actionError } from "@/lib/action-result";
import { dueDateFromDays, parseReaisToCents } from "@/lib/billing/avulsa";

const schema = z.object({
  storeId: z.string().uuid(),
  amount: z.string().trim().max(20),
  description: z.string().trim().min(3, "Descreva a cobrança.").max(120),
  days: z.coerce.number().int().min(1).max(60),
});

/**
 * Envia uma cobrança para uma loja: valor e descrição definidos agora, pelo dono da plataforma.
 * O lojista vê a cobrança em Pagamentos e gera o Pix na hora. Se passar 3 dias do vencimento sem pagar,
 * o painel da loja fica bloqueado até o pagamento (a regra que já existia para a mensalidade).
 */
export async function createChargeAction(input: unknown): Promise<ActionResult> {
  try {
    await requirePlatformAdmin();
  } catch {
    return actionError("Acesso restrito à plataforma.");
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0]?.message ?? "Confira os dados da cobrança.");
  const cents = parseReaisToCents(parsed.data.amount);
  if (cents === null) return actionError("Informe um valor entre R$ 1,00 e R$ 50.000,00.");

  const service = createSupabaseServiceClient();
  const { data: store } = await service.from("stores").select("id, is_platform_owned").eq("id", parsed.data.storeId).maybeSingle();
  if (!store) return actionError("Loja não encontrada.");
  if (store.is_platform_owned) return actionError("A loja da própria plataforma não recebe cobrança.");

  const { error } = await service.from("billing_invoices").insert({
    store_id: store.id,
    kind: "cobranca",
    period_start: new Date().toISOString().slice(0, 10),
    due_date: dueDateFromDays(parsed.data.days),
    amount_cents: cents,
    description: parsed.data.description,
  });
  if (error) return actionError("Não foi possível enviar a cobrança agora.");
  revalidatePath("/plataforma/cobrancas");
  return actionSuccess(undefined);
}

/** Cancela uma cobrança em aberto (por exemplo, enviada por engano). Libera a loja se ela estava bloqueada por ela. */
export async function cancelChargeAction(invoiceId: string): Promise<ActionResult> {
  try {
    await requirePlatformAdmin();
  } catch {
    return actionError("Acesso restrito à plataforma.");
  }
  if (!z.string().uuid().safeParse(invoiceId).success) return actionError("Dados inválidos.");
  const service = createSupabaseServiceClient();
  const { error } = await service.from("billing_invoices").update({ status: "cancelada" }).eq("id", invoiceId).eq("status", "aberta");
  if (error) return actionError("Não foi possível cancelar agora.");
  revalidatePath("/plataforma/cobrancas");
  return actionSuccess(undefined);
}
