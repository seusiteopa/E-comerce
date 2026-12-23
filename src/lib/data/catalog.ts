import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentStore } from "@/lib/store/current";
import { CategoryRow, ProductRow, ProductVariationRow } from "@/types/database";
import { Product } from "@/types";

export interface ProductWithDetails extends ProductRow {
  product_images: { url: string; alt_text: string; display_order: number; media_type: string }[];
  product_variations: ProductVariationRow[];
  digital_assets: { delivery_type: string }[];
  product_option_groups?: { id: string }[];
}

/**
 * Ordem da vitrine definida no admin (arrastar para reordenar).
 * Sem a coluna display_order (migration 037 ainda não aplicada), mantém a
 * ordem de cadastro mais recente primeiro, como era antes.
 */
export function sortByDisplayOrder<T extends { display_order?: number; created_at: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    const orderA = typeof a.display_order === "number" ? a.display_order : null;
    const orderB = typeof b.display_order === "number" ? b.display_order : null;
    if (orderA !== null && orderB !== null && orderA !== orderB) return orderA - orderB;
    if (orderA !== null && orderB === null) return -1;
    if (orderA === null && orderB !== null) return 1;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
}

/** Só categorias que têm produto ativo — categoria vazia some da navegação. */
export function categoriesWithProducts(categories: CategoryRow[], products: { category_slug: string }[]): CategoryRow[] {
  const used = new Set(products.map((p) => p.category_slug));
  return categories.filter((c) => used.has(c.slug));
}

export async function getActiveCategories(): Promise<CategoryRow[]> {
  const supabase = await createSupabaseServerClient();
  const { id: storeId } = await getCurrentStore();
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .eq("store_id", storeId)
    .eq("active", true)
    .order("display_order");

  if (error) throw new Error(`Falha ao carregar categorias: ${error.message}`);
  return data;
}

export async function getTopLevelCategories(): Promise<CategoryRow[]> {
  const categories = await getActiveCategories();
  return categories.filter((c) => !c.parent_slug);
}

export async function getCategoryBySlug(slug: string): Promise<CategoryRow | null> {
  const supabase = await createSupabaseServerClient();
  const { id: storeId } = await getCurrentStore();
  const { data } = await supabase.from("categories").select("*").eq("slug", slug).eq("store_id", storeId)
    .eq("active", true).maybeSingle();
  return data;
}

const PRODUCT_DETAIL_SELECT = `
  *,
  product_images ( url, alt_text, display_order, media_type ),
  product_variations ( * ),
  digital_assets ( delivery_type ),
  product_option_groups ( id )
`;

export async function getActiveProducts(): Promise<ProductWithDetails[]> {
  const supabase = await createSupabaseServerClient();
  const { id: storeId } = await getCurrentStore();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_DETAIL_SELECT)
    .eq("store_id", storeId)
    .eq("status", "ativo")
    .eq("hidden", false)
    .order("created_at", { ascending: false });

  if (error) throw new Error(`Falha ao carregar produtos: ${error.message}`);
  return sortByDisplayOrder(data as unknown as ProductWithDetails[]);
}

export async function getFeaturedProducts(): Promise<ProductWithDetails[]> {
  const supabase = await createSupabaseServerClient();
  const { id: storeId } = await getCurrentStore();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_DETAIL_SELECT)
    .eq("store_id", storeId)
    .eq("status", "ativo")
    .eq("hidden", false)
    .eq("featured", true);

  if (error) throw new Error(`Falha ao carregar produtos em destaque: ${error.message}`);
  return sortByDisplayOrder(data as unknown as ProductWithDetails[]).slice(0, 8);
}

export async function getProductsByCategory(categorySlug: string): Promise<ProductWithDetails[]> {
  const supabase = await createSupabaseServerClient();
  const { id: storeId } = await getCurrentStore();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_DETAIL_SELECT)
    .eq("store_id", storeId)
    .eq("status", "ativo")
    .eq("hidden", false)
    .eq("category_slug", categorySlug);

  if (error) throw new Error(`Falha ao carregar produtos da categoria: ${error.message}`);
  return sortByDisplayOrder(data as unknown as ProductWithDetails[]);
}

export async function getProductBySlug(slug: string): Promise<ProductWithDetails | null> {
  const supabase = await createSupabaseServerClient();
  const { id: storeId } = await getCurrentStore();
  const { data } = await supabase
    .from("products")
    .select(PRODUCT_DETAIL_SELECT)
    .eq("slug", slug)
    .eq("store_id", storeId)
    .eq("status", "ativo")
    .maybeSingle();

  return data as unknown as ProductWithDetails | null;
}

export async function getRelatedProducts(product: ProductRow, limit = 3): Promise<ProductWithDetails[]> {
  const supabase = await createSupabaseServerClient();
  const { id: storeId } = await getCurrentStore();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_DETAIL_SELECT)
    .eq("store_id", storeId)
    .eq("status", "ativo")
    .eq("hidden", false)
    .eq("category_slug", product.category_slug)
    .neq("id", product.id)
    .limit(limit);

  if (error) return [];
  return data as unknown as ProductWithDetails[];
}

export async function searchProducts(query: string): Promise<ProductWithDetails[]> {
  const supabase = await createSupabaseServerClient();
  const { id: storeId } = await getCurrentStore();
  const { data, error } = await supabase
    .from("products")
    .select(PRODUCT_DETAIL_SELECT)
    .eq("store_id", storeId)
    .eq("status", "ativo")
    .eq("hidden", false)
    .or(`name.ilike.%${query}%,short_description.ilike.%${query}%`)
    .limit(30);

  if (error) throw new Error(`Falha na busca: ${error.message}`);
  return data as unknown as ProductWithDetails[];
}

export function mapToProduct(row: ProductWithDetails): Product {
  const digitalAsset = row.digital_assets?.[0];

  const images = [...(row.product_images ?? [])]
    .sort((a, b) => a.display_order - b.display_order)
    .map((img) => ({ url: img.url, alt: img.alt_text, mediaType: (img.media_type as "imagem" | "video") ?? "imagem" }));

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    type: row.type,
    categorySlug: row.category_slug,
    shortDescription: row.short_description ?? "",
    description: row.description ?? "",
    price: Number(row.price),
    promoPrice: row.promo_price ? Number(row.promo_price) : undefined,
    status: row.status,
    featured: row.featured,
    images: images.length > 0 ? images : [{ url: "/placeholder-product.svg", alt: row.name, mediaType: "imagem" as const }],
    variations: row.product_variations?.map((v) => ({
      id: v.id,
      attributes: v.attributes,
      stock: v.stock,
      sku: v.sku,
    })),
    digitalFormat: digitalAsset?.delivery_type,
    freeShipping: typeof row.free_shipping === "boolean" ? row.free_shipping : undefined,
    hasOptions: (row.product_option_groups?.length ?? 0) > 0,
    displayOrder: row.display_order,
  };
}
