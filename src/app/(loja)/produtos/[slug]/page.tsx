import { getProductGroups } from "@/lib/produto/opcoes-data";
import type { SelectableGroup } from "@/lib/produto/opcoes";
import { pickShareVideo } from "@/lib/share/video";
import { ogImageUrl, OG_SIZE } from "@/lib/media/og-image";
import { notFound } from "next/navigation";
import StoreLink from "@/components/store/StoreLink";
import { Metadata } from "next";
import Container from "@/components/ui/Container";
import { CategoryBadge } from "@/components/ui/Badge";
import PriceTag from "@/components/ui/PriceTag";
import ProductBadges from "@/components/loja/ProductBadges";
import { cleanProductDescription, hasFreeShipping } from "@/lib/catalog/display";
import ProductActions from "@/components/loja/ProductActions";
import ShareProductButtons from "@/components/loja/ShareProductButtons";
import FavoriteButton from "@/components/loja/FavoriteButton";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { storeBasePath } from "@/lib/store/base-path";
import ProductGallery from "@/components/loja/ProductGallery";
import BuyNowButton from "@/components/loja/BuyNowButton";
import ProductCard from "@/components/loja/ProductCard";
import {
  getProductBySlug,
  getCategoryBySlug,
  getRelatedProducts,
  mapToProduct,
} from "@/lib/data/catalog";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}


export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const base = await storeBasePath();
  const { slug } = await params;
  const productRow = await getProductBySlug(slug);
  if (!productRow) return { title: "Produto não encontrado" };

  // Primeira mídia do produto, na ordem cadastrada — mas só se for foto:
  // link de WhatsApp/Instagram/etc. não sabe gerar prévia a partir de um
  // vídeo, então se a primeira posição for vídeo, usa a próxima que for
  // imagem (ou nenhuma, se o produto só tiver vídeo).
  const firstPhoto = [...(productRow.product_images ?? [])]
    .sort((a, b) => a.display_order - b.display_order)
    .find((img) => img.media_type !== "video");

  // Vídeo do produto (se houver): a prévia mostra a capa com o botão de play e abre o vídeo.
  const shareVideo = pickShareVideo((productRow.product_images ?? []).map((img) => ({
    url: img.url,
    media_type: img.media_type,
    display_order: img.display_order,
  })));

  return {
    title: productRow.name,
    description: productRow.short_description ?? undefined,
    // O layout raiz define canonical "/" para todas as páginas; aqui cada
    // produto aponta para a própria URL, senão o Google trata o produto
    // como cópia da home.
    alternates: {
      canonical: `${base}/produtos/${slug}`,
    },
    openGraph: {
      title: productRow.name,
      description: productRow.short_description ?? undefined,
      images: firstPhoto ? [{ url: ogImageUrl(firstPhoto.url), ...OG_SIZE, alt: productRow.name }] : [{ url: `${base}/og-loja`, ...OG_SIZE, alt: productRow.name }],
      videos: shareVideo ? [{ url: shareVideo, type: "video/mp4" }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: productRow.name,
      description: productRow.short_description ?? undefined,
      images: firstPhoto ? [ogImageUrl(firstPhoto.url)] : [`${base}/og-loja`],
    },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const productRow = await getProductBySlug(slug);
  if (!productRow || productRow.hidden) notFound();

  const product = mapToProduct(productRow);
  const description = cleanProductDescription(product.description, product.type);
  const showPhysicalPolicy = product.type === "fisico" && hasFreeShipping(product);
  const category = await getCategoryBySlug(product.categorySlug);
  const relatedRows = await getRelatedProducts(productRow);
  const relatedProducts = relatedRows.map(mapToProduct);

  // Se a pessoa está logada, o coração já aparece marcado quando o produto é favorito.
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: favorite } = user
    ? await supabase.from("favorites").select("product_id").eq("profile_id", user.id).eq("product_id", product.id).maybeSingle()
    : { data: null };

  const selectableGroups: SelectableGroup[] = (await getProductGroups(product.id))
    .filter((g): g is typeof g & { id: string } => Boolean(g.id))
    .map((g) => ({
      id: g.id,
      name: g.name,
      required: g.required,
      min_choices: g.min_choices,
      max_choices: g.max_choices,
      options: g.options
        .filter((o): o is typeof o & { id: string } => Boolean(o.id))
        .map((o) => ({ id: o.id, name: o.name, extra_price: o.extra_price })),
    }));

  return (
    <>
      <section className="overflow-x-clip bg-paper py-10 sm:py-20">
        <Container className="max-w-5xl">
          <nav aria-label="Trilha de navegação" className="flex flex-wrap items-center text-xs text-ink-soft">
            <StoreLink href="/produtos" className="hover:text-navy">Produtos</StoreLink>
            <span className="mx-2">/</span>
            <span>{category?.name}</span>
          </nav>

          <div className="mt-6 grid min-w-0 gap-10 lg:grid-cols-2 lg:items-start">
            <div className="min-w-0">
              <ProductGallery media={product.images} productName={product.name} />
              {product.type === "digital" && <BuyNowButton product={product} />}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <CategoryBadge label={category?.name ?? ""} />
              </div>

              <h1 className="mt-4 break-words text-3xl font-semibold leading-tight text-ink sm:text-4xl">{product.name}</h1>
              <div className="mt-3">
                <PriceTag price={product.price} promoPrice={product.promoPrice} size="lg" />
              </div>
              <p className="mt-4 whitespace-pre-line break-words text-base leading-relaxed text-ink-soft">{description}</p>

              <div className="mt-6">
                <ProductBadges product={product} variant="page" />
              </div>

              <div className="mt-6">
                <ProductActions product={product} groups={selectableGroups} />
                <ShareProductButtons name={product.name} slug={product.slug} />
                <FavoriteButton productId={product.id} initialFavorited={Boolean(favorite)} />
              </div>
            </div>
          </div>
        </Container>
      </section>

      {product.serviceIncludes && product.serviceIncludes.length > 0 && (
        <section className="py-16 sm:py-20">
          <Container className="max-w-3xl">
            <h2 className="text-xl font-semibold text-ink">O que está incluso</h2>
            <ul className="mt-5 flex flex-col gap-3">
              {product.serviceIncludes.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-ink-soft">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-navy" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      {(showPhysicalPolicy || product.type === "digital") && (
        <section className="py-12 sm:py-16">
          <Container className="max-w-3xl">
            <h2 className="text-xl font-semibold text-ink">
              {product.type === "digital" ? "Entrega digital" : "Entrega, troca e devolução"}
            </h2>
            {product.type === "digital" ? (
              <ul className="mt-5 flex flex-col gap-3 text-sm leading-relaxed text-ink-soft">
                <li>Entrega digital imediata após a confirmação do pagamento, pelo e-mail informado na compra.</li>
                <li>Quem tem conta também encontra o arquivo na área de downloads.</li>
                <li>Sem envio físico e sem frete. Se o arquivo não abrir ou vier incompleto, fale com o suporte: reenviamos ou reembolsamos.</li>
              </ul>
            ) : (
              <ul className="mt-5 flex flex-col gap-3 text-sm leading-relaxed text-ink-soft">
                <li>Produto internacional com <strong className="text-ink">frete grátis embutido</strong> no preço e <strong className="text-ink">prazo de entrega de 4 a 7 semanas</strong>, com rastreio.</li>
                <li>Arrependimento em até <strong className="text-ink">7 dias corridos após o recebimento</strong>, com reembolso integral e devolução sem custo para você.</li>
                <li>Defeito ou produto diferente do anunciado: troca, reenvio ou reembolso, sem custo para você.</li>
                <li>Cancelamento antes do envio: reembolso integral pelo mesmo meio de pagamento.</li>
              </ul>
            )}
            <p className="mt-5 text-sm text-ink-soft">
              Detalhes em{" "}
              <StoreLink href="/politicas/trocas-e-devolucao" className="font-semibold text-navy hover:underline">
                Trocas e Devolução
              </StoreLink>{" "}
              e nos{" "}
              <StoreLink href="/termos" className="font-semibold text-navy hover:underline">
                Termos de Uso
              </StoreLink>
              .
            </p>
          </Container>
        </section>
      )}

      {relatedProducts.length > 0 && (
        <section className="overflow-x-clip bg-surface py-16 sm:py-20">
          <Container>
            <h2 className="text-2xl font-semibold text-ink">Produtos relacionados</h2>
            <div className="mt-8 grid min-w-0 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {relatedProducts.map((related) => (
                <ProductCard key={related.slug} product={related} />
              ))}
            </div>
          </Container>
        </section>
      )}
    </>
  );
}
