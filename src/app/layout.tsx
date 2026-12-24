import { storeBasePath } from "@/lib/store/base-path";
import type { Metadata, Viewport } from "next";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/space-grotesk/700.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./globals.css";
import { CartProvider } from "@/lib/cart-context";
import { siteConfig, contact } from "@/data/site";
import PwaManager from "@/components/PwaManager";
import AnalyticsTracker from "@/components/analytics/AnalyticsTracker";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { ga4MeasurementValido } from "@/lib/analytics/eventos";
import { getSiteSettings } from "@/lib/data/site-settings";
import { getActiveBanners } from "@/lib/data/banners";
import { getCurrentStore, getRequestOrigin, type CurrentStore } from "@/lib/store/current";
import { ogImageUrl, OG_SIZE } from "@/lib/media/og-image";

// viewport-fit=cover libera a área por baixo do notch/câmera-furo para o
// CSS usar (env(safe-area-inset-*)), necessário pro app rodar em modo
// standalone (instalado) sem conteúdo cortado em aparelhos com notch.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#173F82",
};

export async function generateMetadata(): Promise<Metadata> {
  const [settings, store, origin, base] = await Promise.all([getSiteSettings(), getCurrentStore(), getRequestOrigin(), storeBasePath()]);
  const storeName = settings.site_name?.trim() || store.name || siteConfig.storeName;
  // Loja de cliente: nunca cai na descrição da plataforma; usa o que a própria loja escreveu, ou um texto com o nome dela.
  const description =
    settings.site_description?.trim() ||
    store.og_description ||
    store.description ||
    (store.is_platform_owned ? siteConfig.description : `Compre na ${storeName}.`);
  // A loja da própria plataforma mantém o slogan da marca; as demais usam só o nome (ou o título de OG que o lojista definiu).
  const pageTitle = store.og_title?.trim() || (store.is_platform_owned ? `${storeName} | ${siteConfig.tagline}` : storeName);

  // Primeira foto do banner "principal" vira a imagem de compartilhamento
  // da home — se não tiver banner (ou só tiver vídeo), cai pro padrão.
  const banners = await getActiveBanners("principal").catch(() => []);
  const firstBannerPhoto = banners.find((b) => b.media_type !== "video");
  // Prioridade da imagem de compartilhamento: imagem OG da loja > 1ª foto do banner > padrão da plataforma.
  // Prioridade: imagem OG da loja > 1ª foto do banner > logo da loja > imagem gerada com o nome da loja.
  // A loja da plataforma mantém a imagem padrão da marca.
  // Loja Vecorion: OG própria do admin da loja (campo og_image_url), separada do sistema e do banner.
  // Lojas de cliente: imagem OG própria > banner > logo > imagem gerada.
  const isLojaVecorion = store.is_platform_owned && base === "/lojas/vecorion";
  const ogImage = isLojaVecorion
    ? store.og_image_url && !/og-(sistema-)?vecorion-1200x630/.test(store.og_image_url)
      ? { url: ogImageUrl(store.og_image_url), ...OG_SIZE, alt: "Loja Vecorion — e-books e eletrônicos" }
      : { url: "/social/og-loja-vecorion-1200x630.jpg", width: 1200, height: 630, alt: "Loja Vecorion — e-books e eletrônicos" }
    : store.is_platform_owned
      ? { url: "/plataforma/og-image", width: 1200, height: 630, alt: "Vecorion — sites, lojas e anúncios" }
      : store.og_image_url
        ? { url: ogImageUrl(store.og_image_url), ...OG_SIZE, alt: storeName }
        : firstBannerPhoto
          ? { url: ogImageUrl(firstBannerPhoto.image_url), ...OG_SIZE, alt: storeName }
          : store.logo_url
            ? { url: store.logo_url, ...OG_SIZE, alt: storeName }
            : store.is_platform_owned
              ? { url: "/social/og-sistema-vecorion-1200x630.jpg", width: 1200, height: 630, alt: storeName }
              : { url: `${base}/og-loja`, ...OG_SIZE, alt: storeName };

  return {
    metadataBase: new URL(origin),
    title: {
      default: pageTitle,
      template: `%s | ${storeName}`,
    },
    description,
    // Verificação do Google Search Console da Vecorion (não remover).
    verification: { google: "MoV0-ERz-cvuZ6LcUi0WseHs0ENQZv849bM-Wi3cEAQ" },
    alternates: {
      canonical: base || "/",
    },
    // SEM manifest aqui: página pública (home, serviços, vitrine, login)
    // não é o aplicativo do sistema. Cada área declara o seu: conta,
    // painel e plataforma = sistema; loja = manifest da própria loja;
    // app do cliente = manifest dele. Manifest do sistema na página da
    // loja fazia a loja abrir dentro do app do sistema.
    icons: {
      icon: [
        { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
        { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
        { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
      apple: "/apple-touch-icon.png",
    },
    // Open Graph — controla como o link aparece ao ser compartilhado no
    // WhatsApp/Instagram/Facebook (canal de contato confirmado no briefing).
    openGraph: {
      type: "website",
      locale: "pt_BR",
      siteName: storeName,
      title: pageTitle,
      description,
      url: `${origin}${base}`,
      images: [ogImage],
    },
    twitter: {
      card: "summary_large_image",
      title: pageTitle,
      description,
      images: [ogImage.url],
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

/**
 * Dados estruturados (Schema.org / JSON-LD) — Organization + WebSite.
 * Ajuda buscadores a entender a entidade por trás do site (nome, logo,
 * canais oficiais) e habilita a sitelinks search box em resultados do
 * Google quando aplicável. Marcação de Product/Offer fica para quando as
 * páginas de produto existirem de fato (Etapa 8/11) — não faz sentido
 * declarar Schema de produto para uma página que ainda não existe.
 */
function OrganizationJsonLd({ store, origin }: { store: CurrentStore; origin: string }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${origin}/#organization`,
        name: store.name,
        url: origin,
        logo: store.logo_url ?? `${origin}/brand/vecorion-icone-navy-transparente.png`,
        ...(store.is_platform_owned ? { sameAs: [contact.instagram, contact.instagramFabricio, contact.youtube] } : {}),
      },
      {
        "@type": "WebSite",
        "@id": `${origin}/#website`,
        url: origin,
        name: store.name,
        publisher: { "@id": `${origin}/#organization` },
        inLanguage: "pt-BR",
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [store, origin] = await Promise.all([getCurrentStore(), getRequestOrigin()]);
  // GA4 da loja atual (ID configurável no painel) ou da plataforma (env).
  // Tolerante à migration 040 pendente: sem a coluna, usa só o env.
  let ga4MeasurementId: string | null = process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID?.trim() || null;
  try {
    const { data } = await createSupabaseServiceClient()
      .from("stores")
      .select("ga4_measurement_id")
      .eq("id", store.id)
      .maybeSingle();
    if (data?.ga4_measurement_id) ga4MeasurementId = data.ga4_measurement_id;
  } catch {
    // sem GA4 configurado ainda
  }
  if (!ga4MeasurementValido(ga4MeasurementId)) ga4MeasurementId = null;
  return (
    <html lang="pt-BR">
      <body className="antialiased">
        <a
          href="#conteudo-principal"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-navy focus:px-4 focus:py-2 focus:text-white"
        >
          Pular para o conteúdo principal
        </a>
        <OrganizationJsonLd store={store} origin={origin} />
        <PwaManager />
        <AnalyticsTracker ga4MeasurementId={ga4MeasurementId} />
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
