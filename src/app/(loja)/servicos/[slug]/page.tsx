import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PaginaDeVendas from "@/components/servicos/PaginaDeVendas";
import { paginaServico, paginasServicos } from "@/data/servicos";
import { getPrecosConfigurados } from "@/lib/billing/precos-servicos";

// Preço de robô/curso vem do painel: a página reflete o valor atual.
export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return paginasServicos.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const pagina = paginaServico(slug);
  if (!pagina) return {};
  return {
    title: pagina.nome,
    description: pagina.chamada,
    alternates: { canonical: `/servicos/${pagina.slug}` },
    openGraph: {
      title: `${pagina.nome} — Vecorion`,
      description: pagina.chamada,
      url: `/servicos/${pagina.slug}`,
      images: [{ url: "/social/og-vecorion-1200x630.jpg", width: 1200, height: 630, alt: "Vecorion" }],
    },
  };
}

/** Página de vendas própria do serviço, antes do briefing (Etapas 2 e 3). */
export default async function ServicoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const pagina = paginaServico(slug);
  if (!pagina) notFound();
  const precoConfiguradoCents = pagina.configuravel
    ? (await getPrecosConfigurados())[pagina.configuravel]
    : null;
  return <PaginaDeVendas pagina={pagina} precoConfiguradoCents={precoConfiguradoCents} />;
}
