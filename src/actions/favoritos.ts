"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { requireAuthenticatedProfile, UnauthorizedError } from "@/lib/auth";
import { getCurrentStore } from "@/lib/store/current";
import { ensureStoreCustomer } from "@/lib/store/customer";
import { ActionResult, actionSuccess, actionError } from "@/lib/action-result";
import { logger } from "@/lib/logger";

/**
 * Favorito pertence ao cadastro de comprador DESTA loja: favoritar aqui
 * não aparece na conta de outra loja.
 */
export async function toggleFavoriteAction(productId: string): Promise<ActionResult<{ favorited: boolean }>> {
  try {
    const profile = await requireAuthenticatedProfile();
    const store = await getCurrentStore();
    const customer = await ensureStoreCustomer({ storeId: store.id, profileId: profile.id });
    const service = createSupabaseServiceClient();

    // Produto precisa ser desta loja.
    const { data: product } = await service
      .from("products")
      .select("id")
      .eq("id", productId)
      .eq("store_id", store.id)
      .maybeSingle();
    if (!product) return actionError("Produto não encontrado nesta loja.");

    const scope = customer
      ? service.from("favorites").select("product_id").eq("store_customer_id", customer.id)
      : service.from("favorites").select("product_id").eq("profile_id", profile.id).is("store_customer_id", null);
    const { data: existing } = await scope.eq("product_id", productId).maybeSingle();

    if (existing) {
      const del = service.from("favorites").delete().eq("product_id", productId);
      await (customer
        ? del.eq("store_customer_id", customer.id)
        : del.eq("profile_id", profile.id).is("store_customer_id", null));
      revalidatePath("/minha-conta");
      return actionSuccess({ favorited: false });
    }

    await service.from("favorites").insert({
      profile_id: profile.id,
      store_customer_id: customer?.id ?? null,
      product_id: productId,
    });
    revalidatePath("/minha-conta");
    return actionSuccess({ favorited: true });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return actionError("Você precisa entrar na sua conta desta loja para favoritar produtos.");
    }
    logger.error("Erro ao alternar favorito", { error: String(error) });
    return actionError("Não foi possível atualizar seus favoritos agora.");
  }
}
