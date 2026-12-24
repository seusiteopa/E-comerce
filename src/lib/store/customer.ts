import "server-only";
import crypto from "crypto";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { logger } from "@/lib/logger";
import {
  canClaimGuestOrder,
  hasSystemAccess,
  type BuyerStoreRef,
} from "@/lib/store/customer-access";

/**
 * Cadastro de comprador por loja (migration 048) e trava do sistema.
 * Todas as funções toleram a migration ainda não aplicada: retornam
 * nulo/sem trava em vez de quebrar a loja — a ordem certa é aplicar a
 * migration antes do deploy, mas nada aqui pode derrubar a vitrine.
 */

export interface StoreCustomer {
  id: string;
  store_id: string;
  profile_id: string;
  full_name: string | null;
  phone: string | null;
  marketing_consent: boolean;
  created_at: string;
}

const CUSTOMER_SELECT = "id, store_id, profile_id, full_name, phone, marketing_consent, created_at";

/** Cria (ou encontra) o cadastro de comprador daquela loja. Nunca concede papel de sistema. */
export async function ensureStoreCustomer(input: {
  storeId: string;
  profileId: string;
  fullName?: string | null;
  phone?: string | null;
}): Promise<StoreCustomer | null> {
  try {
    const service = createSupabaseServiceClient();
    const { error } = await service.from("store_customers").upsert(
      {
        store_id: input.storeId,
        profile_id: input.profileId,
        full_name: input.fullName ?? null,
        phone: input.phone ?? null,
        terms_accepted_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "store_id,profile_id", ignoreDuplicates: true }
    );
    if (error) {
      logger.warn("store_customers indisponível (migration 048 aplicada?)", { error: error.message });
      return null;
    }
    return await getStoreCustomer(input.storeId, input.profileId);
  } catch {
    return null;
  }
}

export async function getStoreCustomer(storeId: string, profileId: string): Promise<StoreCustomer | null> {
  try {
    const service = createSupabaseServiceClient();
    const { data } = await service
      .from("store_customers")
      .select(CUSTOMER_SELECT)
      .eq("store_id", storeId)
      .eq("profile_id", profileId)
      .maybeSingle();
    return (data as StoreCustomer | null) ?? null;
  } catch {
    return null;
  }
}

/** Lojas onde a pessoa é compradora (cadastro por loja), para a lista dela. */
export async function listBuyerStores(profileId: string): Promise<(BuyerStoreRef & { logo_url: string | null })[]> {
  try {
    const service = createSupabaseServiceClient();
    const { data } = await service
      .from("store_customers")
      .select("stores(slug, name, logo_url)")
      .eq("profile_id", profileId)
      .order("created_at", { ascending: true });
    const stores: (BuyerStoreRef & { logo_url: string | null })[] = [];
    for (const row of data ?? []) {
      const store = (Array.isArray(row.stores) ? row.stores[0] : row.stores) as
        | { slug: string; name: string; logo_url: string | null }
        | null;
      if (store) stores.push({ slug: store.slug, name: store.name, logo_url: store.logo_url });
    }
    return stores;
  } catch {
    return [];
  }
}

/**
 * A pessoa pode entrar no sistema Vecorion (/conta)? Só com papel de
 * sistema ou acesso explícito. Se a migration 048 ainda não foi
 * aplicada (coluna ausente), não trava ninguém — comportamento antigo
 * até a migration entrar.
 */
export async function profileHasSystemAccess(profileId: string): Promise<boolean> {
  try {
    const service = createSupabaseServiceClient();
    const { data: profile, error } = await service
      .from("profiles")
      .select("platform_access, role")
      .eq("id", profileId)
      .maybeSingle();
    if (error) return true; // coluna ainda não existe: não trancar cliente atual
    if (!profile) return false;
    if (profile.platform_access === true || profile.role === "administrador") return true;

    const exists = async (table: string, column: string) => {
      const { data } = await service.from(table).select(column).eq(column, profileId).limit(1);
      return (data ?? []).length > 0;
    };
    const [isPlatformAdmin, isStoreMember, hasServiceBrief, hasSubscription, isAgencyOwner, isAgencyClient] =
      await Promise.all([
        exists("platform_admins", "user_id"),
        exists("store_members", "user_id"),
        exists("service_briefs", "user_id"),
        exists("service_subscriptions", "user_id"),
        exists("partners", "owner_user_id"),
        exists("partner_clients", "client_user_id"),
      ]);
    return hasSystemAccess({
      platformAccess: false,
      isPlatformAdmin,
      isStoreMember,
      hasServiceBrief,
      hasSubscription,
      isAgencyOwner,
      isAgencyClient,
    });
  } catch {
    return true;
  }
}

/** Concede acesso ao sistema quando a pessoa entra de propósito no fluxo da Vecorion. */
export async function grantPlatformAccess(profileId: string): Promise<void> {
  try {
    const service = createSupabaseServiceClient();
    await service.from("profiles").update({ platform_access: true }).eq("id", profileId);
  } catch {
    // migration 048 ainda não aplicada: nada a conceder por enquanto
  }
}

// ---------------------------------------------------------------------------
// Resgate de pedido de visitante (token de uso único; só o hash no banco)
// ---------------------------------------------------------------------------

const CLAIM_TOKEN_TTL_DAYS = 30;

function hashClaimToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/** Gera o token de resgate de um pedido de visitante. Retorna o token cru (vai só no e-mail). */
export async function createOrderClaimToken(orderId: string, storeId: string): Promise<string | null> {
  try {
    const token = crypto.randomBytes(32).toString("base64url");
    const service = createSupabaseServiceClient();
    const { error } = await service.from("order_claim_tokens").insert({
      order_id: orderId,
      store_id: storeId,
      token_hash: hashClaimToken(token),
      expires_at: new Date(Date.now() + CLAIM_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString(),
    });
    if (error) {
      logger.warn("Não foi possível gerar token de resgate (migration 048 aplicada?)", { error: error.message });
      return null;
    }
    return token;
  } catch {
    return null;
  }
}

export type ClaimResult =
  | { ok: true; orderId: string }
  | { ok: false; reason: "invalido" | "expirado" | "ja_vinculado" };

/**
 * Vincula um pedido de visitante ao cadastro de comprador daquela loja.
 * Exige o token que só chegou no e-mail da compra — digitar o e-mail
 * nunca basta. Token é de uso único e expira.
 */
export async function claimGuestOrder(input: {
  token: string;
  customer: StoreCustomer;
}): Promise<ClaimResult> {
  const service = createSupabaseServiceClient();
  const { data: tokenRow } = await service
    .from("order_claim_tokens")
    .select("id, order_id, store_id, expires_at, used_at")
    .eq("token_hash", hashClaimToken(input.token))
    .maybeSingle();
  if (!tokenRow) return { ok: false, reason: "invalido" };
  if (tokenRow.used_at) return { ok: false, reason: "invalido" };
  if (new Date(tokenRow.expires_at).getTime() <= Date.now()) return { ok: false, reason: "expirado" };

  const { data: order } = await service
    .from("orders")
    .select("id, store_id, profile_id, store_customer_id")
    .eq("id", tokenRow.order_id)
    .maybeSingle();
  if (!order) return { ok: false, reason: "invalido" };
  if (order.profile_id !== null || order.store_customer_id !== null) {
    return { ok: false, reason: "ja_vinculado" };
  }
  const allowed = canClaimGuestOrder(
    order,
    input.customer,
    { expiresAt: new Date(tokenRow.expires_at), usedAt: tokenRow.used_at ? new Date(tokenRow.used_at) : null },
    new Date()
  );
  if (!allowed) return { ok: false, reason: "invalido" };

  // Marca o token como usado primeiro (uso único mesmo com clique duplo).
  const { data: burned } = await service
    .from("order_claim_tokens")
    .update({ used_at: new Date().toISOString() })
    .eq("id", tokenRow.id)
    .is("used_at", null)
    .select("id");
  if (!burned || burned.length === 0) return { ok: false, reason: "invalido" };

  const { error } = await service
    .from("orders")
    .update({ store_customer_id: input.customer.id, profile_id: input.customer.profile_id })
    .eq("id", order.id)
    .is("store_customer_id", null)
    .is("profile_id", null);
  if (error) {
    logger.error("Falha ao vincular pedido resgatado", { orderId: order.id, error: error.message });
    return { ok: false, reason: "invalido" };
  }
  return { ok: true, orderId: order.id };
}
