import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PaginaDeVendas from "@/components/servicos/PaginaDeVendas";
import { paginaServico, paginasServicos } from "@/data/servicos";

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
    },
  };
}

/** Página de vendas própria do serviço, antes do briefing (Etapa 2). */
export default async function ServicoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const pagina = paginaServico(slug);
  if (!pagina) notFound();
  return <PaginaDeVendas pagina={pagina} />;
}
