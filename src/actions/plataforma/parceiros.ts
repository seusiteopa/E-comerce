"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requirePlatformAdmin } from "@/lib/platform";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { ActionResult, actionSuccess, actionError } from "@/lib/action-result";
import {
  sincronizarAcessoAgenciaCliente,
  sincronizarComissaoAgencia,
} from "@/lib/partners/carteira";
import { percentualValido } from "@/lib/partners/comissao";

/**
 * Agência com carteira de clientes (Etapa 6): o cliente se registra
 * sozinho, com a conta dele; a plataforma distribui manualmente cada
 * cliente para uma agência (nada automático por link) e o cliente autoriza
 * o acesso na conta dele. Comissão recorrente com percentual configurável
 * (geral ou por agência; vazio = a definir, sem cálculo) e extrato para a
 * plataforma pagar por fora — sem pagamento automático.
 */

function revalidar() {
  revalidatePath("/plataforma/parceiros");
  revalidatePath("/parceiro");
  revalidatePath("/conta/agencia");
}

async function assertAdmin(): Promise<boolean> {
  try {
    await requirePlatformAdmin();
    return true;
  } catch {
    return false;
  }
}

/** Cadastra uma agência para um usuário já existente (pelo e-mail dele). Só a plataforma faz isso. */
export async function createPartnerAction(input: unknown): Promise<ActionResult> {
  if (!(await assertAdmin())) return actionError("Acesso restrito à plataforma.");
  const parsed = z.object({ name: z.string().trim().min(2).max(120), ownerEmail: z.string().trim().email() }).safeParse(input);
  if (!parsed.success) return actionError("Confira o nome e o e-mail da agência.");

  const service = createSupabaseServiceClient();
  const { data: list } = await service.auth.admin.listUsers({ page: 1, perPage: 1000 });
  const owner = list?.users.find((u) => u.email?.toLowerCase() === parsed.data.ownerEmail.toLowerCase());
  if (!owner) return actionError("Não há usuário com esse e-mail. A pessoa precisa criar a conta primeiro.");

  const { error } = await service.from("partners").insert({ name: parsed.data.name, owner_user_id: owner.id, status: "ativo" });
  if (error) return actionError("Não foi possível cadastrar a agência (talvez ela já exista).");
  revalidar();
  return actionSuccess(undefined);
}

/** Ativa ou suspende uma agência. Suspensa, ela perde o acesso às lojas da carteira na hora. */
export async function setPartnerStatusAction(partnerId: string, status: "ativo" | "suspenso"): Promise<ActionResult> {
  if (!(await assertAdmin())) return actionError("Acesso restrito à plataforma.");
  const service = createSupabaseServiceClient();
  const { error } = await service.from("partners").update({ status }).eq("id", partnerId);
  if (error) return actionError("Não foi possível alterar a agência.");
  const { data: carteira } = await service
    .from("partner_clients")
    .select("client_user_id")
    .eq("partner_id", partnerId);
  for (const c of carteira ?? []) await sincronizarAcessoAgenciaCliente(c.client_user_id);
  revalidar();
  return actionSuccess(undefined);
}

/**
 * Distribui manualmente um cliente para uma agência (ou redistribui).
 * Nasce 'aguardando_autorizacao': a agência só acessa depois que o cliente
 * autorizar na conta dele. A conta continua sendo do cliente.
 */
export async function assignClientToPartnerAction(input: unknown): Promise<ActionResult> {
  if (!(await assertAdmin())) return actionError("Acesso restrito à plataforma.");
  const parsed = z
    .object({ clientUserId: z.string().uuid(), partnerId: z.string().uuid() })
    .safeParse(input);
  if (!parsed.success) return actionError("Confira o cliente e a agência.");
  const admin = await requirePlatformAdmin().catch(() => null);

  const service = createSupabaseServiceClient();
  const [{ data: partner }, { data: profile }] = await Promise.all([
    service.from("partners").select("id, owner_user_id").eq("id", parsed.data.partnerId).maybeSingle(),
    service.from("profiles").select("id, role").eq("id", parsed.data.clientUserId).maybeSingle(),
  ]);
  if (!partner) return actionError("Agência não encontrada.");
  if (!profile) return actionError("Cliente não encontrado.");
  if (partner.owner_user_id === parsed.data.clientUserId) {
    return actionError("A agência não pode ser cliente dela mesma.");
  }

  const now = new Date().toISOString();
  const { data: existing } = await service
    .from("partner_clients")
    .select("id, partner_id, status")
    .eq("client_user_id", parsed.data.clientUserId)
    .maybeSingle();
  if (existing?.partner_id === parsed.data.partnerId && existing.status !== "revogado") {
    return actionError("Este cliente já está na carteira dessa agência.");
  }

  const { error } = existing
    ? await service
        .from("partner_clients")
        .update({
          partner_id: parsed.data.partnerId,
          status: "aguardando_autorizacao",
          assigned_by: admin?.id ?? null,
          assigned_at: now,
          authorized_at: null,
          revoked_at: null,
          updated_at: now,
        })
        .eq("id", existing.id)
    : await service.from("partner_clients").insert({
        partner_id: parsed.data.partnerId,
        client_user_id: parsed.data.clientUserId,
        status: "aguardando_autorizacao",
        assigned_by: admin?.id ?? null,
        assigned_at: now,
      });
  if (error) {
    return actionError(
      "Não foi possível distribuir o cliente. Confira se a migration 042 já foi aplicada no Supabase.",
    );
  }
  await sincronizarAcessoAgenciaCliente(parsed.data.clientUserId);
  revalidar();
  return actionSuccess(undefined);
}

/** Tira o cliente da carteira (volta a aguardar distribuição) e retira o acesso da agência. */
export async function unassignClientAction(clientUserId: string): Promise<ActionResult> {
  if (!(await assertAdmin())) return actionError("Acesso restrito à plataforma.");
  const service = createSupabaseServiceClient();
  const { error } = await service
    .from("partner_clients")
    .delete()
    .eq("client_user_id", clientUserId);
  if (error) return actionError("Não foi possível retirar o cliente da carteira.");
  await sincronizarAcessoAgenciaCliente(clientUserId);
  revalidar();
  return actionSuccess(undefined);
}

/**
 * Vincula uma loja a uma agência pelo caminho antigo: vira distribuição do
 * cliente dono da loja para a agência, aguardando a autorização dele.
 * Sem agência = tira o cliente da carteira.
 */
export async function linkStoreToPartnerAction(storeId: string, partnerId: string | null): Promise<ActionResult> {
  if (!(await assertAdmin())) return actionError("Acesso restrito à plataforma.");
  const service = createSupabaseServiceClient();
  const { data: store } = await service
    .from("stores")
    .select("id, owner_id")
    .eq("id", storeId)
    .maybeSingle();
  if (!store?.owner_id) return actionError("Loja sem cliente dono para distribuir.");
  if (!partnerId) return unassignClientAction(store.owner_id);
  return assignClientToPartnerAction({ clientUserId: store.owner_id, partnerId });
}

/**
 * Percentual da comissão: geral (partnerId null) ou próprio da agência.
 * Vazio apaga o valor (volta a "a definir" / usa o geral) e nada é
 * calculado enquanto não houver percentual. Ao definir, o extrato das
 * agências afetadas é sincronizado (pendentes acompanham o novo valor).
 */
export async function setCommissionPercentAction(input: unknown): Promise<ActionResult> {
  if (!(await assertAdmin())) return actionError("Acesso restrito à plataforma.");
  const parsed = z
    .object({
      partnerId: z.string().uuid().nullable(),
      percent: z.union([z.string(), z.number(), z.null()]),
    })
    .safeParse(input);
  if (!parsed.success) return actionError("Confira o percentual.");
  const percent =
    parsed.data.percent === null || parsed.data.percent === ""
      ? null
      : percentualValido(parsed.data.percent);
  if (parsed.data.percent !== null && parsed.data.percent !== "" && percent === null) {
    return actionError("Percentual precisa ficar entre 0 e 100.");
  }

  const service = createSupabaseServiceClient();
  const { error } = parsed.data.partnerId
    ? await service
        .from("partners")
        .update({ commission_percent: percent })
        .eq("id", parsed.data.partnerId)
    : await service
        .from("partner_commission_settings")
        .upsert(
          { id: 1, commission_percent: percent, updated_at: new Date().toISOString() },
          { onConflict: "id" },
        );
  if (error) {
    return actionError(
      "Não foi possível salvar o percentual. Confira se a migration 042 já foi aplicada no Supabase.",
    );
  }

  if (parsed.data.partnerId) {
    await sincronizarComissaoAgencia(parsed.data.partnerId);
  } else {
    const { data: partners } = await service.from("partners").select("id");
    for (const p of partners ?? []) await sincronizarComissaoAgencia(p.id);
  }
  revalidar();
  return actionSuccess(undefined);
}

/** Recalcula o extrato de uma agência (ou de todas, sem partnerId). */
export async function syncCommissionAction(
  partnerId: string | null,
): Promise<ActionResult<{ criados: number; atualizados: number; percentual: number | null }>> {
  if (!(await assertAdmin())) return actionError("Acesso restrito à plataforma.");
  const service = createSupabaseServiceClient();
  const ids = partnerId
    ? [partnerId]
    : ((await service.from("partners").select("id")).data ?? []).map((p) => p.id as string);
  let criados = 0;
  let atualizados = 0;
  let percentual: number | null = null;
  for (const id of ids) {
    const r = await sincronizarComissaoAgencia(id);
    criados += r.criados;
    atualizados += r.atualizados;
    percentual = r.percentual;
  }
  revalidar();
  return actionSuccess({ criados, atualizados, percentual });
}

/** Marca um lançamento do extrato como pago (pagamento por fora) ou cancelado/pendente. */
export async function setCommissionEntryStatusAction(input: unknown): Promise<ActionResult> {
  if (!(await assertAdmin())) return actionError("Acesso restrito à plataforma.");
  const parsed = z
    .object({
      entryId: z.string().uuid(),
      status: z.enum(["pendente", "pago", "cancelado"]),
    })
    .safeParse(input);
  if (!parsed.success) return actionError("Confira o lançamento.");
  const service = createSupabaseServiceClient();
  const { error } = await service
    .from("partner_commission_entries")
    .update({
      status: parsed.data.status,
      paid_at: parsed.data.status === "pago" ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", parsed.data.entryId);
  if (error) return actionError("Não foi possível atualizar o lançamento.");
  revalidar();
  return actionSuccess(undefined);
}
