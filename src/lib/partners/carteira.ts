import "server-only";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { logger } from "@/lib/logger";
import {
  montarLancamentos,
  percentualDaAgencia,
  type ComissaoFonte,
} from "@/lib/partners/comissao";

/**
 * Carteira da agência (Etapa 6): distribuição manual pela plataforma +
 * autorização registrada do cliente. Só com status 'autorizado' (e agência
 * ativa) o usuário da agência vira membro 'agencia' das lojas do cliente —
 * produtos, configuração, banners e pedidos pelo painel da loja. Serviços
 * (sites/imagens/vídeos/redes/anúncios/robô/curso) e Analytics da carteira
 * são lidos na área da agência sempre filtrando pelos clientes autorizados.
 * Tolerante à migration 042 pendente: sem as tabelas, nada quebra e nenhum
 * acesso novo é liberado.
 */

export type PartnerClientStatus = "aguardando_autorizacao" | "autorizado" | "revogado";

export interface PartnerClientRow {
  id: string;
  partner_id: string;
  client_user_id: string;
  status: PartnerClientStatus;
  assigned_at: string;
  authorized_at: string | null;
  revoked_at: string | null;
}

const KIND_LABEL: Record<string, string> = {
  loja: "Loja virtual",
  site: "Site personalizado",
  "redes-sociais": "Redes sociais",
  "gestao-anuncios": "Gestão de anúncios",
  curso: "Curso online",
  robo: "Robô Instagram + WhatsApp",
  app: "Aplicativo",
  imagens: "Imagens",
  videos: "Vídeos",
};

export function rotuloServico(kind: string | null | undefined): string {
  return (kind && KIND_LABEL[kind]) || "Serviço Vecorion";
}

/** Percentual geral configurado no painel (null = a definir / 042 pendente). */
export async function getPercentualGeralComissao(): Promise<number | null> {
  try {
    const service = createSupabaseServiceClient();
    const { data, error } = await service
      .from("partner_commission_settings")
      .select("commission_percent")
      .eq("id", 1)
      .maybeSingle();
    if (error || !data) return null;
    const n = Number(data.commission_percent);
    return data.commission_percent !== null && Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

/** Percentual que vale para a agência (o dela ou o geral; null = a definir). */
export async function getPercentualComissaoAgencia(partnerId: string): Promise<number | null> {
  try {
    const service = createSupabaseServiceClient();
    const [{ data: partner }, geral] = await Promise.all([
      service.from("partners").select("commission_percent").eq("id", partnerId).maybeSingle(),
      getPercentualGeralComissao(),
    ]);
    return percentualDaAgencia(partner?.commission_percent ?? null, geral);
  } catch {
    return null;
  }
}

/**
 * Sincroniza o acesso da agência às lojas de um cliente com o estado da
 * carteira: autorizado + agência ativa libera (membro 'agencia' + vínculo
 * stores.partner_id); qualquer outro estado retira. Chamado ao distribuir,
 * autorizar, revogar, redistribuir e suspender/reativar a agência.
 */
export async function sincronizarAcessoAgenciaCliente(clientUserId: string): Promise<void> {
  try {
    const service = createSupabaseServiceClient();
    const { data: vinculo, error } = await service
      .from("partner_clients")
      .select("partner_id, status")
      .eq("client_user_id", clientUserId)
      .maybeSingle();
    if (error) return; // migration 042 pendente: não mexe em acesso nenhum

    const { data: stores } = await service
      .from("stores")
      .select("id, partner_id")
      .eq("owner_id", clientUserId)
      .eq("is_platform_owned", false);
    const storeIds = (stores ?? []).map((s) => s.id);
    if (storeIds.length === 0) return;

    let agenciaUserId: string | null = null;
    let agenciaId: string | null = null;
    if (vinculo?.status === "autorizado") {
      const { data: partner } = await service
        .from("partners")
        .select("id, owner_user_id, status")
        .eq("id", vinculo.partner_id)
        .maybeSingle();
      if (partner?.status === "ativo") {
        agenciaUserId = partner.owner_user_id;
        agenciaId = partner.id;
      }
    }

    // Retira membros 'agencia' que não são a agência autorizada atual.
    const { data: membros } = await service
      .from("store_members")
      .select("store_id, user_id")
      .in("store_id", storeIds)
      .eq("role", "agencia");
    for (const m of membros ?? []) {
      if (m.user_id !== agenciaUserId) {
        await service
          .from("store_members")
          .delete()
          .eq("store_id", m.store_id)
          .eq("user_id", m.user_id)
          .eq("role", "agencia");
      }
    }

    for (const store of stores ?? []) {
      if (agenciaUserId && agenciaId) {
        await service
          .from("store_members")
          .upsert(
            { store_id: store.id, user_id: agenciaUserId, role: "agencia" },
            { onConflict: "store_id,user_id", ignoreDuplicates: true },
          );
        if (store.partner_id !== agenciaId) {
          await service.from("stores").update({ partner_id: agenciaId }).eq("id", store.id);
        }
      } else if (store.partner_id) {
        await service.from("stores").update({ partner_id: null }).eq("id", store.id);
      }
    }
  } catch (e) {
    logger.error("Erro ao sincronizar acesso da agência", {
      clientUserId,
      error: e instanceof Error ? e.message : String(e),
    });
  }
}

/** Fontes pagas de um cliente que podem gerar comissão da agência. */
async function fontesDoCliente(clientUserId: string): Promise<ComissaoFonte[]> {
  const service = createSupabaseServiceClient();
  const fontes: ComissaoFonte[] = [];

  const { data: stores } = await service
    .from("stores")
    .select("id, name")
    .eq("owner_id", clientUserId)
    .eq("is_platform_owned", false);
  const storeName = new Map((stores ?? []).map((s) => [s.id, s.name as string]));
  const storeIds = [...storeName.keys()];

  // Assinaturas e pacotes pagos pelo cliente (1º mês, mensalidade, pacote,
  // taxa da Play Store).
  const { data: pagamentos } = await service
    .from("service_payments")
    .select("id, kind, amount_cents, paid_at, subscription_id")
    .eq("user_id", clientUserId)
    .eq("status", "pago")
    .not("paid_at", "is", null);
  const subIds = [...new Set((pagamentos ?? []).map((p) => p.subscription_id).filter(Boolean))];
  const subKind = new Map<string, string>();
  if (subIds.length) {
    const { data: subs } = await service
      .from("service_subscriptions")
      .select("id, service_kind, label")
      .in("id", subIds);
    for (const s of subs ?? []) subKind.set(s.id, s.label || rotuloServico(s.service_kind));
  }
  for (const p of pagamentos ?? []) {
    const servico = p.subscription_id ? subKind.get(p.subscription_id) : null;
    fontes.push({
      sourceKind: p.kind === "pacote" ? "pacote" : p.kind === "play_store" ? "play_store" : "assinatura",
      sourceId: p.id,
      description:
        p.kind === "primeiro_mes"
          ? `${servico ?? "Assinatura"} — 1º mês (90% OFF)`
          : p.kind === "mensalidade"
            ? `${servico ?? "Assinatura"} — mensalidade`
            : p.kind === "pacote"
              ? "Pacote de imagens/vídeos"
              : "Taxa única de publicação na Play Store",
      baseAmountCents: p.amount_cents,
      referenceAt: p.paid_at,
    });
  }

  if (storeIds.length) {
    // Vendas pagas nas lojas do cliente.
    const { data: pedidos } = await service
      .from("orders")
      .select("id, store_id, total, updated_at")
      .in("store_id", storeIds)
      .in("status", ["pago", "em_separacao", "enviado", "entregue"])
      .gt("total", 0);
    for (const o of pedidos ?? []) {
      fontes.push({
        sourceKind: "venda_loja",
        sourceId: o.id,
        description: `Venda na loja ${storeName.get(o.store_id) ?? ""} — pedido ${String(o.id).slice(0, 8)}`,
        baseAmountCents: Math.round(Number(o.total) * 100),
        referenceAt: o.updated_at,
      });
    }
    // Cobranças da loja pagas (mensalidade legada, destaque, criação assistida).
    const { data: cobrancas } = await service
      .from("billing_invoices")
      .select("id, store_id, kind, amount_cents, paid_at")
      .in("store_id", storeIds)
      .eq("status", "paga")
      .not("paid_at", "is", null)
      .gt("amount_cents", 0);
    const cobrancaLabel: Record<string, string> = {
      mensalidade: "Mensalidade da loja",
      destaque: "Destaque na vitrine",
      implantacao: "Criação assistida da loja",
    };
    for (const c of cobrancas ?? []) {
      fontes.push({
        sourceKind: "cobranca_loja",
        sourceId: c.id,
        description: `${cobrancaLabel[c.kind] ?? "Cobrança da loja"} — ${storeName.get(c.store_id) ?? ""}`,
        baseAmountCents: c.amount_cents,
        referenceAt: c.paid_at,
      });
    }
  }
  return fontes;
}

export interface SyncComissaoResultado {
  ok: boolean;
  percentual: number | null;
  criados: number;
  atualizados: number;
}

/**
 * Gera/atualiza o extrato de comissão da agência a partir dos pagamentos e
 * vendas dos clientes da carteira enquanto estavam nela. Idempotente: um
 * lançamento por fonte; lançamento pendente acompanha o percentual atual,
 * pago/cancelado nunca é reescrito. Sem percentual definido, não calcula.
 */
export async function sincronizarComissaoAgencia(partnerId: string): Promise<SyncComissaoResultado> {
  const percentual = await getPercentualComissaoAgencia(partnerId);
  if (percentual === null) return { ok: true, percentual: null, criados: 0, atualizados: 0 };
  try {
    const service = createSupabaseServiceClient();
    const { data: carteira, error } = await service
      .from("partner_clients")
      .select("client_user_id, status, assigned_at, revoked_at")
      .eq("partner_id", partnerId)
      .in("status", ["autorizado", "revogado"]);
    if (error) return { ok: false, percentual, criados: 0, atualizados: 0 };

    let criados = 0;
    let atualizados = 0;
    for (const cliente of carteira ?? []) {
      const fontes = await fontesDoCliente(cliente.client_user_id);
      const lancamentos = montarLancamentos(fontes, percentual, {
        desde: cliente.assigned_at,
        ate: cliente.status === "revogado" ? cliente.revoked_at : null,
      });
      if (lancamentos.length === 0) continue;

      const { data: existentes } = await service
        .from("partner_commission_entries")
        .select("id, source_kind, source_id, status, commission_percent, commission_cents")
        .eq("partner_id", partnerId)
        .eq("client_user_id", cliente.client_user_id);
      const porFonte = new Map(
        (existentes ?? []).map((e) => [`${e.source_kind}:${e.source_id}`, e]),
      );

      for (const l of lancamentos) {
        const existente = porFonte.get(`${l.sourceKind}:${l.sourceId}`);
        if (!existente) {
          const { error: insertError } = await service
            .from("partner_commission_entries")
            .insert({
              partner_id: partnerId,
              client_user_id: cliente.client_user_id,
              source_kind: l.sourceKind,
              source_id: l.sourceId,
              description: l.description,
              base_amount_cents: l.baseAmountCents,
              commission_percent: l.commissionPercent,
              commission_cents: l.commissionCents,
              reference_at: l.referenceAt,
              status: "pendente",
            });
          if (!insertError) criados += 1;
        } else if (
          existente.status === "pendente" &&
          (Number(existente.commission_percent) !== l.commissionPercent ||
            existente.commission_cents !== l.commissionCents)
        ) {
          const { error: updateError } = await service
            .from("partner_commission_entries")
            .update({
              commission_percent: l.commissionPercent,
              commission_cents: l.commissionCents,
              base_amount_cents: l.baseAmountCents,
              description: l.description,
              updated_at: new Date().toISOString(),
            })
            .eq("id", existente.id)
            .eq("status", "pendente");
          if (!updateError) atualizados += 1;
        }
      }
    }
    return { ok: true, percentual, criados, atualizados };
  } catch (e) {
    logger.error("Erro ao sincronizar comissão da agência", {
      partnerId,
      error: e instanceof Error ? e.message : String(e),
    });
    return { ok: false, percentual, criados: 0, atualizados: 0 };
  }
}
