import Link from "next/link";
import type { Metadata } from "next";
import Reveal from "@/components/servicos/Reveal";
import { fluxoContratacao, precoCard, servicos } from "@/data/servicos";
import { getPrecosConfigurados } from "@/lib/billing/precos-servicos";
import { whatsappHref } from "@/data/site";

export const metadata: Metadata = {
  title: "Vecorion — Loja, site, imagens, vídeos e serviços para o seu negócio",
  description:
    "A Vecorion constrói sua loja virtual, site personalizado, imagens e vídeos, redes sociais e anúncios. Assinaturas com 90% OFF no primeiro mês. E a Loja Vecorion com e-books e eletrônicos.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Vecorion — Tecnologia para o seu negócio vender e aparecer",
    description: "Loja virtual, site, imagens, vídeos e mais, com 90% OFF no primeiro mês das assinaturas.",
    url: "/",
    images: [{ url: "/social/og-vecorion-1200x630.jpg", width: 1200, height: 630, alt: "Vecorion" }],
  },
};

/**
 * Home da plataforma (Etapa 2 — 23/12/2026): vitrine de serviços com preço e
 * 90% OFF visíveis, card da Loja Vecorion, passo a passo do fluxo real e
 * motion dark tech. Substitui o HTML estático antigo (sem preços).
 */
export const dynamic = "force-dynamic";

export default async function InicioPlataformaPage() {
  const precosConfigurados = await getPrecosConfigurados();
  return (
    <div className="min-h-screen bg-navy-deep text-white">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-navy-deep/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3 sm:px-8">
          <Link href="/" className="flex items-center gap-2" aria-label="Vecorion — início">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/plataforma/assets/logo-vecorion.png" alt="" className="h-10 w-auto mix-blend-screen" />
            <span className="text-lg font-bold tracking-wide">Vecorion</span>
          </Link>
          <nav aria-label="Principal" className="flex items-center gap-2 text-sm sm:gap-5">
            <a href="#servicos" className="hidden px-2 py-2 text-white/70 transition hover:text-white sm:block">Serviços</a>
            <a href="#como-funciona" className="hidden px-2 py-2 text-white/70 transition hover:text-white sm:block">Como funciona</a>
            <Link href="/lojas/vecorion" className="hidden px-2 py-2 text-white/70 transition hover:text-white md:block">Loja Vecorion</Link>
            <Link href="/login" className="px-2 py-2 font-medium text-white/85 transition hover:text-white">Entrar</Link>
            <Link
              href="/servicos"
              className="rounded-full bg-ciano px-4 py-2 font-bold text-navy-deep transition hover:-translate-y-0.5 hover:opacity-90"
            >
              Começar
            </Link>
          </nav>
        </div>
      </header>

      <main id="conteudo-principal">
        {/* Hero */}
        <section className="dark-tech">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-14 sm:px-8 sm:pb-24 sm:pt-20 lg:grid-cols-[1.15fr_0.85fr]">
            <div>
              <p className="animate-float-glow inline-flex items-center gap-2 rounded-full border border-ciano/40 px-3 py-1 font-mono-label text-xs uppercase text-ciano">
                <span className="animate-pulse-dot h-2 w-2 rounded-full bg-ciano" aria-hidden="true" />
                90% OFF no primeiro mês das assinaturas
              </p>
              <h1 className="mt-5 text-4xl font-bold leading-[1.05] sm:text-6xl">
                Sua loja, seu site e seu conteúdo,{" "}
                <span className="texto-gradiente-tech">construídos pela Vecorion</span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-white/75 sm:text-lg">
                Você conta o que precisa no briefing, paga o primeiro mês com 90% de desconto e acompanha
                análise, produção e entrega no card do pedido, dentro da sua conta.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/servicos/loja-virtual"
                  className="shine-tech inline-flex items-center justify-center rounded-full bg-ciano px-7 py-3.5 text-sm font-bold text-navy-deep transition hover:-translate-y-0.5 hover:opacity-90"
                >
                  Criar minha loja — 1º mês R$ 8,99
                </Link>
                <Link
                  href="#servicos"
                  className="inline-flex items-center justify-center rounded-full border border-white/25 px-7 py-3.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:border-ciano/60 hover:text-ciano"
                >
                  Ver todos os serviços
                </Link>
              </div>
              <p className="mt-5 text-sm text-white/60">
                Site por R$ 2,99 no 1º mês · Loja por R$ 8,99 · Redes sociais por R$ 4,99 — depois, valor normal no Pix Automático.
              </p>
            </div>

            <div className="relative mx-auto w-full max-w-md" aria-hidden="true">
              <svg viewBox="0 0 520 520" fill="none" className="w-full">
                <g className="orbit-spin">
                  <ellipse cx="260" cy="260" rx="248" ry="96" transform="rotate(-24 260 260)" stroke="#22d3ee" strokeOpacity="0.55" />
                  <circle cx="468" cy="188" r="7" fill="#22d3ee" />
                </g>
                <g className="orbit-spin-reverse">
                  <ellipse cx="260" cy="260" rx="248" ry="96" transform="rotate(24 260 260)" stroke="#2a3a52" />
                  <circle cx="58" cy="188" r="5" fill="#eaf0f5" />
                </g>
                <circle cx="260" cy="260" r="168" stroke="#2a3a52" />
                <circle cx="260" cy="260" r="108" stroke="#2a3a52" strokeDasharray="3 9" />
                <circle cx="260" cy="260" r="46" stroke="#22d3ee" strokeOpacity="0.7" />
                <circle cx="260" cy="260" r="7" fill="#22d3ee" />
              </svg>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/plataforma/assets/logo-vecorion.png"
                alt=""
                className="absolute left-1/2 top-1/2 w-44 -translate-x-1/2 -translate-y-1/2 mix-blend-screen sm:w-52"
              />
            </div>
          </div>
        </section>

        {/* Serviços + Loja Vecorion */}
        <section id="servicos" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-16 sm:px-8 sm:py-20">
          <Reveal>
            <p className="font-mono-label text-xs uppercase text-ciano">Serviços Vecorion</p>
            <h2 className="mt-3 max-w-2xl text-3xl font-bold leading-tight sm:text-4xl">
              Tudo o que o seu negócio precisa para vender e aparecer
            </h2>
          </Reveal>

          <div className="mt-10 grid min-w-0 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <Reveal className="h-full">
              <article className="shine-tech glow-ciano card-dark-tech flex h-full flex-col rounded-3xl border border-ciano/60 bg-gradient-to-b from-ciano/15 to-white/5 p-6">
                <p className="font-mono-label text-xs uppercase text-ciano">Comprar agora</p>
                <h3 className="mt-2 text-xl font-bold">Loja Vecorion</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-white/75">
                  E-books com entrega digital imediata e eletrônicos com frete grátis embutido e prazo de 4 a 7 semanas.
                </p>
                <p className="mt-4 text-sm font-semibold text-ciano">Comprar sem criar conta, pagando no Pix</p>
                <Link
                  href="/lojas/vecorion"
                  className="mt-4 inline-flex items-center justify-center rounded-full bg-ciano px-5 py-2.5 text-sm font-bold text-navy-deep transition hover:opacity-90"
                >
                  Ver a loja
                </Link>
              </article>
            </Reveal>

            {servicos.map((servico, index) => (
              <Reveal key={servico.slug} delay={(index % 3) * 90} className="h-full">
                <article className="card-dark-tech flex h-full flex-col rounded-3xl border border-white/12 bg-white/5 p-6">
                  <h3 className="text-lg font-bold">{servico.nome}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-white/70">{servico.resumo}</p>
                  <p className="mt-4 text-base font-bold text-white">{precoCard(servico, precosConfigurados).preco}</p>
                  {precoCard(servico, precosConfigurados).primeiroMes && (
                    <p className="text-sm font-semibold text-ciano">{precoCard(servico, precosConfigurados).primeiroMes}</p>
                  )}
                  <Link
                    href={servico.href}
                    className="mt-4 inline-flex items-center justify-center rounded-full border border-ciano/50 px-5 py-2.5 text-sm font-semibold text-ciano transition hover:bg-ciano hover:text-navy-deep"
                  >
                    {servico.cta}
                  </Link>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Como funciona */}
        <section id="como-funciona" className="dark-tech scroll-mt-24">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
            <Reveal>
              <p className="font-mono-label text-xs uppercase text-ciano">Como funciona</p>
              <h2 className="mt-3 max-w-2xl text-3xl font-bold leading-tight sm:text-4xl">
                Do briefing à entrega, sem você precisar correr atrás
              </h2>
            </Reveal>
            <ol className="mt-10 grid min-w-0 gap-5 sm:grid-cols-2 lg:grid-cols-5">
              {fluxoContratacao.map((passo, index) => (
                <li key={passo.titulo}>
                  <Reveal delay={index * 90} className="h-full">
                    <div className="card-dark-tech h-full rounded-3xl border border-white/12 bg-white/5 p-5">
                      <span className="font-mono-label text-xs uppercase text-ciano">Passo {index + 1}</span>
                      <h3 className="mt-2 text-base font-bold">{passo.titulo}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-white/70">{passo.texto}</p>
                    </div>
                  </Reveal>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Chamada final */}
        <section className="mx-auto max-w-6xl px-5 py-16 text-center sm:px-8 sm:py-24">
          <Reveal>
            <h2 className="mx-auto max-w-2xl text-3xl font-bold leading-tight sm:text-5xl">
              Comece hoje com <span className="texto-gradiente-tech">90% OFF</span> no primeiro mês
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base text-white/70">
              Escolha o serviço, preencha o briefing e acompanhe tudo pela sua conta.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                href="/servicos"
                className="shine-tech inline-flex items-center justify-center rounded-full bg-ciano px-7 py-3.5 text-sm font-bold text-navy-deep transition hover:-translate-y-0.5 hover:opacity-90"
              >
                Ver serviços e preços
              </Link>
              <a
                href={whatsappHref("Olá! Conheci a Vecorion e gostaria de saber mais sobre os serviços.")}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center rounded-full border border-white/25 px-7 py-3.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:border-ciano/60 hover:text-ciano"
              >
                Falar no WhatsApp
              </a>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 sm:px-8 md:flex-row md:items-start md:justify-between">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/plataforma/assets/logo-vecorion.png" alt="Vecorion" className="h-12 w-auto mix-blend-screen" />
            <p className="mt-3 max-w-sm text-sm text-white/60">
              Tecnologia para transformar ideias em presença digital: lojas, sites, imagens, vídeos e mais.
            </p>
          </div>
          <nav aria-label="Rodapé" className="grid grid-cols-2 gap-x-10 gap-y-2 text-sm">
            <Link href="/servicos" className="py-1 text-white/75 transition hover:text-ciano">Serviços</Link>
            <Link href="/lojas/vecorion" className="py-1 text-white/75 transition hover:text-ciano">Loja Vecorion</Link>
            <Link href="/sobre" className="py-1 text-white/75 transition hover:text-ciano">Sobre</Link>
            <Link href="/faq" className="py-1 text-white/75 transition hover:text-ciano">Perguntas frequentes</Link>
            <Link href="/contato" className="py-1 text-white/75 transition hover:text-ciano">Contato</Link>
            <Link href="/login" className="py-1 text-white/75 transition hover:text-ciano">Entrar</Link>
            <Link href="/termos" className="py-1 text-white/75 transition hover:text-ciano">Termos de uso</Link>
            <Link href="/privacidade" className="py-1 text-white/75 transition hover:text-ciano">Privacidade</Link>
          </nav>
        </div>
        <p className="mx-auto max-w-6xl px-5 pb-10 text-xs text-white/40 sm:px-8">© 2026 Vecorion. Todos os direitos reservados.</p>
      </footer>
    </div>
  );
}
