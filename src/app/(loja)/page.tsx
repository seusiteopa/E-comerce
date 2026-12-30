import type { Metadata } from "next";
import { generateMetadata as rootMetadata } from "@/app/layout";
import { pickShareVideo } from "@/lib/share/video";
import { Fragment } from "react";
import { getSiteSettings } from "@/lib/data/site-settings";
import { resolveHomeOrder, type HomeSection } from "@/lib/store/home-order";
import StoreLink from "@/components/store/StoreLink";
import Container from "@/components/ui/Container";
import ProductGrid from "@/components/loja/ProductGrid";
import HomeBanner from "@/components/loja/HomeBanner";
import HomeBannerCarousel from "@/components/loja/HomeBannerCarousel";
import { categoriesWithProducts, getFeaturedProducts, getActiveProducts, getActiveCategories, mapToProduct } from "@/lib/data/catalog";
import { getCurrentStore } from "@/lib/store/current";
import CategoryFilterableGrid from "@/components/loja/CategoryFilterableGrid";
import { getActiveBanners } from "@/lib/data/banners";
import StoreStatusNotice from "@/components/loja/StoreStatusNotice";
import RestauranteInfo from "@/components/loja/RestauranteInfo";
import { isRestaurante, restauranteConfig } from "@/lib/store/restaurante";

// Home enxuta: banner + vitrine, sem categorização explícita por tipo de
// produto e sem blocos de texto longos — pedido do dono da loja.

/** Prévia da home: a mesma do layout raiz, com o vídeo do primeiro banner principal (se houver). */
export async function generateMetadata(): Promise<Metadata> {
  const [base, store] = await Promise.all([rootMetadata(), getCurrentStore()]);
  // A home da loja usa o manifest DA LOJA (nunca o do sistema): sem isto,
  // o metadata da raiz sobrescrevia o layout da loja e a loja abria
  // dentro do aplicativo do sistema Vecorion.
  const comManifestDaLoja: Metadata = {
    ...base,
    manifest: `/pwa/loja/${store.slug}/manifest.webmanifest`,
    appleWebApp: { capable: true, title: store.name, statusBarStyle: "black-translucent" },
  };
  const banners = await getActiveBanners("principal").catch(() => []);
  const video = pickShareVideo(banners.map((b) => ({ url: b.image_url, media_type: b.media_type, display_order: b.display_order })));
  if (!video) return comManifestDaLoja;
  return {
    ...comManifestDaLoja,
    openGraph: {
      ...(base.openGraph ?? {}),
      videos: [{ url: video, type: "video/mp4" }],
    },
  };
}

export default async function HomePage({ searchParams }: { searchParams: Promise<{ carrinho?: string }> }) {
  const { carrinho } = await searchParams;
  const [featuredRows, allRows, banners, secondaryBanners, categories] = await Promise.all([
    getFeaturedProducts(),
    getActiveProducts(),
    getActiveBanners("principal"),
    getActiveBanners("secundario"),
    getActiveCategories(),
  ]);
  const settings = await getSiteSettings();
  const store = await getCurrentStore();
  // Sem produto marcado como destaque a seção some e o banner secundário
  // encosta no principal (era o caso da Loja Vecorion e da Pama Kakis).
  // Em qualquer loja, os primeiros produtos da vitrine viram os destaques
  // para manter: banner principal → destaques → banner secundário → catálogo.
  const featured = (featuredRows.length > 0 ? featuredRows : allRows.slice(0, 8)).map(mapToProduct);
  const all = allRows.map(mapToProduct);

  // Loja Vecorion (modelo): banner principal, destaques, secundários, catálogo.
  const order = store.is_platform_owned ? resolveHomeOrder(undefined) : resolveHomeOrder(settings.home_order);
  const sections: Record<HomeSection, React.ReactNode> = {
    banner: <HomeBanner banners={banners} />,
    secundarios: secondaryBanners.length > 0 ? (
      <Container className="py-6">
        <HomeBannerCarousel banners={secondaryBanners} variant="secundario" />
      </Container>
    ) : null,
    destaques: featured.length > 0 ? (
      <section className="py-10 sm:py-14">
        <Container>
          <div className="flex items-end justify-between">
            <h1 className="text-xl font-semibold text-ink sm:text-2xl">Destaques</h1>
            <StoreLink href="/produtos" className="text-sm font-semibold text-navy hover:underline">
              Ver tudo →
            </StoreLink>
          </div>
          <div className="mt-6">
            <ProductGrid products={featured} />
          </div>
        </Container>
      </section>
    ) : null,
    catalogo: (
      <section className="pb-14 pt-2 sm:pb-20">
        <Container>
          <div className="mb-6"><StoreStatusNotice /></div>
          <CategoryFilterableGrid
            products={all}
            categories={categoriesWithProducts(categories, allRows).map((c) => ({ slug: c.slug, name: c.name }))}
            physicalLabel={store.is_platform_owned ? "Eletrônicos" : "Produtos físicos"}
            digitalLabel={store.is_platform_owned ? "E-books" : "Produtos digitais"}
          />
        </Container>
      </section>
    ),
  };

  return (
    <>
      {carrinho === "vazio" && (
        <Container className="pt-6">
          <p role="status" className="rounded-2xl border border-line bg-surface p-4 text-sm text-ink">
            Seu carrinho está vazio. Escolha um produto para continuar a compra.
          </p>
        </Container>
      )}
      {isRestaurante(store.store_type) && <RestauranteInfo config={restauranteConfig(settings)} />}
      {order.map((key) => (
        <Fragment key={key}>{sections[key]}</Fragment>
      ))}
    </>
  );
}
