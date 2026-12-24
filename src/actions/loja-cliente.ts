"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { requireAuthenticatedProfile, UnauthorizedError } from "@/lib/auth";
import { getCurrentStore, getRequestOrigin } from "@/lib/store/current";
import { storeBasePath } from "@/lib/store/base-path";
import {
  claimGuestOrder,
  createOrderClaimToken,
  ensureStoreCustomer,
} from "@/lib/store/customer";
import { sendTransactionalEmail } from "@/lib/integrations/email";
import { rateLimit, TOO_MANY_MESSAGE } from "@/lib/security/rate-limit";
import { ActionResult, actionSuccess, actionError } from "@/lib/action-result";
import { logger } from "@/lib/logger";

/**
 * Ações da conta do comprador DENTRO da loja (/lojas/<loja>/minha-conta).
 * Nada aqui concede acesso ao sistema Vecorion.
 */

/** Volta para a conta da loja com aviso (formulários simples, sem JS). */
async function backToAccount(message: { aviso?: string; erro?: string }): Promise<never> {
  const base = await storeBasePath();
  const params = new URLSearchParams();
  if (message.aviso) params.set("aviso", message.aviso);
  if (message.erro) params.set("erro", message.erro);
  redirect(`${base}/minha-conta?${params.toString()}`);
}

async function currentCustomer() {
  const profile = await requireAuthenticatedProfile();
  const store = await getCurrentStore();
  const customer = await ensureStoreCustomer({
    storeId: store.id,
    profileId: profile.id,
    fullName: profile.full_name,
  });
  return { profile, store, customer };
}

/** Vincula pedido de visitante usando o token que chegou no e-mail da compra. */
export async function claimOrderAction(formData: FormData): Promise<void> {
  const token = String(formData.get("token") ?? "").trim();
  if (!token) await backToAccount({ erro: "Link de resgate inválido." });
  try {
    const { customer } = await currentCustomer();
    if (!customer) await backToAccount({ erro: "Não foi possível abrir sua conta nesta loja agora." });
    const result = await claimGuestOrder({ token, customer: customer! });
    if (!result.ok) {
      if (result.reason === "expirado") {
        await backToAccount({ erro: "Este link expirou. Peça um novo link pelo e-mail da compra, na página de entrar da loja." });
      }
      if (result.reason === "ja_vinculado") {
        await backToAccount({ erro: "Este pedido já está vinculado a uma conta." });
      }
      await backToAccount({ erro: "Link de resgate inválido ou já usado." });
    }
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      await backToAccount({ erro: "Entre na sua conta desta loja para vincular o pedido." });
    }
    // redirect() lança por dentro: deixa passar.
    if (error && typeof error === "object" && "digest" in error) throw error;
    logger.error("Erro no resgate de pedido", { error: String(error) });
    await backToAccount({ erro: "Não foi possível vincular o pedido agora." });
  }
  revalidatePath("/minha-conta");
  await backToAccount({ aviso: "Pedido vinculado à sua conta nesta loja." });
}

const emailSchema = z.string().trim().email();

/**
 * "Comprei como visitante": envia links de resgate para o e-mail da
 * compra, só dos pedidos de visitante DESTA loja. A resposta é sempre a
 * mesma, exista ou não pedido — nunca confirma e-mail de ninguém.
 */
export async function requestClaimLinksAction(formData: FormData): Promise<ActionResult> {
  const parsed = emailSchema.safeParse(String(formData.get("email") ?? ""));
  if (!parsed.success) return actionError("Informe um e-mail válido.");
  if (!(await rateLimit("resgate-pedido", 5, 60 * 60))) return actionError(TOO_MANY_MESSAGE);

  try {
    const store = await getCurrentStore();
    const base = await storeBasePath();
    const origin = await getRequestOrigin();
    const service = createSupabaseServiceClient();
    const email = parsed.data.toLowerCase();
    const pattern = email.replace(/[%_\\]/g, (c) => `\\${c}`);
    const { data: orders } = await service
      .from("orders")
      .select("id, customer_name")
      .eq("store_id", store.id)
      .is("profile_id", null)
      .is("store_customer_id", null)
      .ilike("payer_email", pattern)
      .order("created_at", { ascending: false })
      .limit(5);

    for (const order of orders ?? []) {
      const token = await createOrderClaimToken(order.id, store.id);
      if (!token) continue;
      await sendTransactionalEmail({
        event: "resgate_pedido",
        to: { email, name: order.customer_name ?? "Cliente" },
        data: {
          storeName: store.name,
          orderId: order.id.slice(0, 8),
          link: `${origin}${base}/minha-conta?resgate=${encodeURIComponent(token)}`,
        },
      }).catch((error) =>
        logger.warn("Falha ao enviar link de resgate", { error: String(error) })
      );
    }
  } catch (error) {
    logger.warn("Falha no pedido de links de resgate", { error: String(error) });
  }
  return actionSuccess(undefined);
}

/** Atualiza nome/telefone/consentimento do cadastro DESTA loja. */
export async function updateStoreCustomerAction(formData: FormData): Promise<void> {
  try {
    const { customer } = await currentCustomer();
    if (!customer) await backToAccount({ erro: "Não foi possível abrir sua conta nesta loja agora." });
    const service = createSupabaseServiceClient();
    const { error } = await service
      .from("store_customers")
      .update({
        full_name: String(formData.get("fullName") ?? "").trim() || null,
        phone: String(formData.get("phone") ?? "").trim() || null,
        marketing_consent: formData.get("marketingConsent") === "on",
        updated_at: new Date().toISOString(),
      })
      .eq("id", customer!.id);
    if (error) await backToAccount({ erro: "Não foi possível salvar agora." });
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    if (error instanceof UnauthorizedError) await backToAccount({ erro: "Entre na sua conta desta loja." });
    await backToAccount({ erro: "Não foi possível salvar agora." });
  }
  revalidatePath("/minha-conta");
  await backToAccount({ aviso: "Dados salvos nesta loja." });
}

const addressSchema = z.object({
  label: z.string().trim().min(1).max(40).default("Principal"),
  zipCode: z.string().trim().min(8).max(10),
  street: z.string().trim().min(1),
  number: z.string().trim().min(1),
  complement: z.string().trim().optional(),
  neighborhood: z.string().trim().min(1),
  city: z.string().trim().min(1),
  state: z.string().trim().length(2),
});

/** Endereço salvo no cadastro desta loja (não aparece em outras lojas). */
export async function createStoreAddressAction(formData: FormData): Promise<void> {
  try {
    const { profile, customer } = await currentCustomer();
    if (!customer) await backToAccount({ erro: "Não foi possível abrir sua conta nesta loja agora." });
    const parsed = addressSchema.safeParse({
      label: formData.get("label") || "Principal",
      zipCode: formData.get("zipCode"),
      street: formData.get("street"),
      number: formData.get("number"),
      complement: formData.get("complement") || undefined,
      neighborhood: formData.get("neighborhood"),
      city: formData.get("city"),
      state: formData.get("state"),
    });
    if (!parsed.success) await backToAccount({ erro: "Verifique os campos do endereço." });
    const service = createSupabaseServiceClient();
    const { error } = await service.from("addresses").insert({
      profile_id: profile.id,
      store_customer_id: customer!.id,
      label: parsed.data!.label,
      zip_code: parsed.data!.zipCode,
      street: parsed.data!.street,
      number: parsed.data!.number,
      complement: parsed.data!.complement ?? null,
      neighborhood: parsed.data!.neighborhood,
      city: parsed.data!.city,
      state: parsed.data!.state.toUpperCase(),
    });
    if (error) await backToAccount({ erro: "Não foi possível salvar o endereço agora." });
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    if (error instanceof UnauthorizedError) await backToAccount({ erro: "Entre na sua conta desta loja." });
    await backToAccount({ erro: "Não foi possível salvar o endereço agora." });
  }
  revalidatePath("/minha-conta");
  await backToAccount({ aviso: "Endereço salvo nesta loja." });
}

export async function deleteStoreAddressAction(formData: FormData): Promise<void> {
  try {
    const { customer } = await currentCustomer();
    if (!customer) await backToAccount({ erro: "Não foi possível abrir sua conta nesta loja agora." });
    const addressId = String(formData.get("addressId") ?? "");
    const service = createSupabaseServiceClient();
    const { error } = await service
      .from("addresses")
      .delete()
      .eq("id", addressId)
      .eq("store_customer_id", customer!.id);
    if (error) await backToAccount({ erro: "Não foi possível remover o endereço." });
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    if (error instanceof UnauthorizedError) await backToAccount({ erro: "Entre na sua conta desta loja." });
    await backToAccount({ erro: "Não foi possível remover o endereço." });
  }
  revalidatePath("/minha-conta");
  await backToAccount({ aviso: "Endereço removido desta loja." });
}

/** Sai da conta (a sessão é a mesma, mas a pessoa volta para a vitrine). */
export async function storeLogoutAction() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  const base = await storeBasePath();
  const { redirect } = await import("next/navigation");
  redirect(base || "/");
}
