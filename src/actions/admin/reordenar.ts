"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentStore } from "@/lib/store/current";
import { requireAdminProfile } from "@/lib/auth";
import { ActionResult, actionSuccess, actionError } from "@/lib/action-result";
import { logger } from "@/lib/logger";

async function guardAdmin(): Promise<boolean> {
  try {
    await requireAdminProfile();
    return true;
  } catch {
    return false;
  }
}

/**
 * Salva a ordem dos produtos da vitrine (arrastar no admin).
 * A ordem gravada em products.display_order é a exibida na loja.
 * Requer a migration 037 aplicada.
 */
export async function reorderProductsAction(productIds: string[]): Promise<ActionResult> {
  if (!(await guardAdmin())) return actionError("Acesso restrito ao painel administrativo.");
  if (!Array.isArray(productIds) || productIds.length === 0 || productIds.length > 500) {
    return actionError("Lista de produtos inválida.");
  }
  const supabase = await createSupabaseServerClient();
  const { id: storeId } = await getCurrentStore();

  // Só produtos desta loja entram na reordenação.
  const { data: owned } = await supabase.from("products").select("id").eq("store_id", storeId).in("id", productIds);
  const ownedIds = new Set((owned ?? []).map((p) => p.id));
  const ordered = productIds.filter((id) => ownedIds.has(id));
  if (ordered.length === 0) return actionError("Nenhum produto desta loja na lista.");

  for (let index = 0; index < ordered.length; index++) {
    const { error } = await supabase
      .from("products")
      .update({ display_order: index })
      .eq("id", ordered[index])
      .eq("store_id", storeId);
    if (error) {
      logger.error("Falha ao salvar ordem da vitrine", { error: error.message });
      return actionError(
        "Não foi possível salvar a ordem. Se a migration 037 ainda não foi aplicada no Supabase, aplique e tente de novo."
      );
    }
  }
  revalidatePath("/", "layout");
  return actionSuccess(undefined);
}

/**
 * Salva a ordem das mídias de um produto (imagem principal → vídeo em 2º →
 * demais imagens, ou a ordem que o lojista arrastar). A loja exibe nessa ordem.
 */
export async function reorderProductMediaAction(productId: string, mediaIds: string[]): Promise<ActionResult> {
  if (!(await guardAdmin())) return actionError("Acesso restrito ao painel administrativo.");
  if (!Array.isArray(mediaIds) || mediaIds.length === 0 || mediaIds.length > 100) {
    return actionError("Lista de mídias inválida.");
  }
  const supabase = await createSupabaseServerClient();
  const { id: storeId } = await getCurrentStore();

  const { data: product } = await supabase
    .from("products")
    .select("id")
    .eq("id", productId)
    .eq("store_id", storeId)
    .maybeSingle();
  if (!product) return actionError("Produto não encontrado nesta loja.");

  const { data: owned } = await supabase.from("product_images").select("id").eq("product_id", productId).in("id", mediaIds);
  const ownedIds = new Set((owned ?? []).map((m) => m.id));
  const ordered = mediaIds.filter((id) => ownedIds.has(id));
  if (ordered.length !== mediaIds.length) return actionError("Alguma mídia não pertence a este produto.");

  for (let index = 0; index < ordered.length; index++) {
    const { error } = await supabase
      .from("product_images")
      .update({ display_order: index })
      .eq("id", ordered[index])
      .eq("product_id", productId);
    if (error) {
      logger.error("Falha ao salvar ordem das mídias", { productId, error: error.message });
      return actionError("Não foi possível salvar a ordem das mídias. Tente novamente.");
    }
  }
  revalidatePath("/", "layout");
  return actionSuccess(undefined);
}

/** Salva a ordem dos banners (arrastar no admin). Banner é só banner: não vira OG. */
export async function reorderBannersAction(bannerIds: string[]): Promise<ActionResult> {
  if (!(await guardAdmin())) return actionError("Acesso restrito ao painel administrativo.");
  if (!Array.isArray(bannerIds) || bannerIds.length === 0 || bannerIds.length > 200) return actionError("Lista de banners inválida.");
  const supabase = await createSupabaseServerClient();
  const { id: storeId } = await getCurrentStore();
  const { data: owned } = await supabase.from("banners").select("id").eq("store_id", storeId).in("id", bannerIds);
  const ownedIds = new Set((owned ?? []).map((b) => b.id));
  const ordered = bannerIds.filter((id) => ownedIds.has(id));
  if (ordered.length !== bannerIds.length) return actionError("Algum banner não pertence a esta loja.");
  for (let index = 0; index < ordered.length; index++) {
    const { error } = await supabase.from("banners").update({ display_order: index }).eq("id", ordered[index]).eq("store_id", storeId);
    if (error) return actionError("Não foi possível salvar a ordem dos banners.");
  }
  revalidatePath("/", "layout");
  return actionSuccess(undefined);
}
