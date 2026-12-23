import { MetadataRoute } from "next";
import { headers } from "next/headers";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { getCurrentStore, getRequestOrigin } from "@/lib/store/current";
import { cleanHost, isPlatformRootHost } from "@/lib/store/host";

export const dynamic = "force-dynamic"; // depende de consulta ao banco, não pode ser force-static

/**
 * Sitemap só com URLs vivas e canônicas (Etapa 1 — 23/12/2026):
 * - páginas institucionais reais na raiz (serviços, termos, privacidade...);
 * - no endereço da plataforma, produtos/categorias da loja padrão vivem em
 *   /lojas/<slug>/... (a raiz /produtos redireciona para lá);
 * - categorias vazias/legado ficam de fora;
 * - sem lastModified inventado nas páginas estáticas.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = await getRequestOrigin();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const isPlatformAddress = isPlatformRootHost(host) || cleanHost(host) === "localhost";

  const staticRoutes = isPlatformAddress
    ? ["", "/servicos", "/servicos/loja-virtual", "/servicos/site", "/servicos/imagens-videos", "/servicos/redes-sociais", "/servicos/gestao-anuncios", "/servicos/robo", "/servicos/curso", "/servicos/aplicativo", "/sobre", "/faq", "/contato", "/termos", "/privacidade", "/politicas/trocas-e-devolucao"]
    : ["", "/produtos", "/sobre", "/faq", "/contato"];
  const staticEntries: MetadataRoute.Sitemap = staticRoutes.map((route) => ({
    url: `${origin}${route}`,
    changeFrequency: "weekly",
    priority: route === "" ? 1 : 0.8,
  }));

  try {
    const supabase = await createSupabaseServerClient();
    const store = await getCurrentStore();
    const base = isPlatformAddress ? `/lojas/${store.slug}` : "";
    const [{ data: products }, { data: categories }] = await Promise.all([
      supabase
        .from("products")
        .select("slug, updated_at, category_slug")
        .eq("store_id", store.id)
        .eq("status", "ativo")
        .eq("hidden", false),
      supabase.from("categories").select("slug").eq("store_id", store.id).eq("active", true),
    ]);

    const storeEntry: MetadataRoute.Sitemap = isPlatformAddress
      ? [{ url: `${origin}${base}`, changeFrequency: "daily", priority: 0.9 }]
      : [];

    const productEntries: MetadataRoute.Sitemap = (products ?? []).map((p) => ({
      url: `${origin}${base}/produtos/${p.slug}`,
      lastModified: new Date(p.updated_at),
      changeFrequency: "weekly",
      priority: 0.7,
    }));

    const categoriesWithProducts = new Set((products ?? []).map((p) => p.category_slug));
    const categoryEntries: MetadataRoute.Sitemap = (categories ?? [])
      .filter((c) => categoriesWithProducts.has(c.slug))
      .map((c) => ({
        url: `${origin}${base}/categorias/${c.slug}`,
        changeFrequency: "weekly",
        priority: 0.6,
      }));

    // Indexação automática: toda loja ativa e todo site liberado entram
    // sozinhos no sitemap assim que são publicados — o Google relê o
    // sitemap periodicamente e descobre as URLs novas sem pedido manual.
    let extraEntries: MetadataRoute.Sitemap = [];
    if (isPlatformAddress) {
      try {
        const service = createSupabaseServiceClient();
        const [{ data: lojas }, { data: sites }] = await Promise.all([
          service.from("stores").select("id, slug, updated_at").eq("status", "ativa"),
          service.from("service_briefs").select("site_slug, released_at").eq("kind", "site").not("site_slug", "is", null).not("released_at", "is", null),
        ]);
        const outrasLojas = (lojas ?? []).filter((l) => l.slug !== store.slug);
        extraEntries = [
          ...outrasLojas.map((l) => ({ url: `${origin}/lojas/${l.slug}`, lastModified: l.updated_at ? new Date(l.updated_at) : undefined, changeFrequency: "daily" as const, priority: 0.9 })),
          ...(sites ?? []).map((site) => ({ url: `${origin}/sites/${site.site_slug}`, lastModified: site.released_at ? new Date(site.released_at) : undefined, changeFrequency: "weekly" as const, priority: 0.8 })),
        ];
        if (outrasLojas.length > 0) {
          const { data: produtosLojas } = await service
            .from("products")
            .select("slug, updated_at, store_id")
            .in("store_id", outrasLojas.map((l) => l.id))
            .eq("status", "ativo")
            .eq("hidden", false);
          const slugPorLoja = new Map(outrasLojas.map((l) => [l.id, l.slug]));
          extraEntries.push(
            ...(produtosLojas ?? []).map((prod) => ({
              url: `${origin}/lojas/${slugPorLoja.get(prod.store_id)}/produtos/${prod.slug}`,
              lastModified: new Date(prod.updated_at),
              changeFrequency: "weekly" as const,
              priority: 0.7,
            })),
          );
        }
      } catch {
        extraEntries = [];
      }
    }

    return [...staticEntries, ...storeEntry, ...productEntries, ...categoryEntries, ...extraEntries];
  } catch {
    // Se o banco estiver indisponível no momento da geração, o sitemap
    // ainda assim retorna as rotas estáticas — melhor um sitemap parcial
    // do que uma falha total de build/deploy.
    return staticEntries;
  }
}
