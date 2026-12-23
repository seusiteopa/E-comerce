import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/ui/Container";
import { fluxoContratacao, precoCard, servicos } from "@/data/servicos";
import { getPrecosConfigurados } from "@/lib/billing/precos-servicos";
import { getCurrentStore } from "@/lib/store/current";

export const metadata: Metadata = {
  title: "Serviços",
  description:
    "Serviços da Vecorion: loja virtual, site personalizado, imagens e vídeos, redes sociais, gestão de anúncios, curso e robô Instagram + WhatsApp. Assinaturas com 90% OFF no primeiro mês.",
  alternates: { canonical: "/servicos" },
  openGraph: {
    title: "Serviços Vecorion — loja, site, redes sociais, anúncios e mais",
    description:
      "Assinaturas com 90% OFF no primeiro mês: loja virtual, site personalizado, redes sociais, gestão de anúncios, curso, aplicativo e robô Instagram + WhatsApp.",
    url: "/servicos",
    images: [{ url: "/social/og-vecorion-1200x630.jpg", width: 1200, height: 630, alt: "Vecorion" }],
  },
};

/** Índice de serviços: todos têm página de vendas própria (Etapas 2 e 3). */
export default async function ServicosPage() {
  const store = await getCurrentStore();
  const precosConfigurados = await getPrecosConfigurados();
  const lojaHref = store.is_platform_owned ? `/lojas/${store.slug}` : "/produtos";

  return (
    <>
      <section className="dark-tech">
        <Container className="py-14 sm:py-20">
          <p className="animate-float-glow inline-block rounded-full border border-ciano/40 px-3 py-1 font-mono-label text-xs uppercase text-ciano">Serviços Vecorion</p>
          <h1 className="mt-3 max-w-2xl text-3xl font-semibold leading-tight sm:text-5xl">
            Sua presença digital, construída pela Vecorion
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/75">
            Loja, site, conteúdo e anúncios em um só sistema. Toda assinatura tem{" "}
            <strong className="text-ciano">90% OFF no primeiro mês</strong> e, depois, Pix Automático no valor normal.
          </p>
        </Container>
      </section>

      <section className="py-12 sm:py-16">
        <Container>
          <div className="grid min-w-0 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <article className="animate-fade-slide card-tech glow-ciano flex flex-col rounded-2xl border border-ciano/50 bg-navy-deep p-6 text-white">
              <h2 className="text-lg font-semibold">Loja Vecorion</h2>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-white/75">
                E-books com entrega digital imediata e eletrônicos com frete grátis embutido e prazo de 4 a 7 semanas.
              </p>
              <p className="mt-4 text-sm font-semibold text-ciano">Comprar sem criar conta, pagando no Pix</p>
              <Link
                href={lojaHref}
                className="mt-4 inline-flex items-center justify-center rounded-full bg-ciano px-5 py-2.5 text-sm font-semibold text-navy-deep transition hover:opacity-90"
              >
                Ver a loja
              </Link>
            </article>

            {servicos.map((servico) => (
              <article
                key={servico.slug}
                className="animate-fade-slide card-tech flex flex-col rounded-2xl border border-line bg-surface p-6 shadow-sm"
              >
                <h2 className="text-lg font-semibold text-ink">{servico.nome}</h2>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-soft">{servico.resumo}</p>
                <p className="mt-4 text-base font-semibold text-ink">{precoCard(servico, precosConfigurados).preco}</p>
                {precoCard(servico, precosConfigurados).primeiroMes && (
                  <p className="text-sm font-semibold text-navy">{precoCard(servico, precosConfigurados).primeiroMes}</p>
                )}
                <Link
                  href={servico.href}
                  className="mt-4 inline-flex items-center justify-center rounded-full bg-navy px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
                >
                  {servico.cta}
                </Link>
              </article>
            ))}
          </div>
        </Container>
      </section>

      <section className="bg-surface py-12 sm:py-16">
        <Container>
          <h2 className="text-2xl font-semibold text-ink">Como funciona a contratação</h2>
          <ol className="mt-8 grid min-w-0 gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {fluxoContratacao.map((passo, index) => (
              <li key={passo.titulo} className="rounded-2xl border border-line bg-paper p-5">
                <span className="font-mono-label text-xs uppercase text-navy">Passo {index + 1}</span>
                <h3 className="mt-2 text-base font-semibold text-ink">{passo.titulo}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{passo.texto}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>
    </>
  );
}
