import Link from "next/link";
import { Check } from "lucide-react";
import Container from "@/components/ui/Container";
import Reveal from "@/components/servicos/Reveal";
import { fluxoContratacao, formatarReais, primeiroMesCents, type PaginaServico } from "@/data/servicos";

/**
 * Modelo de página de vendas de um serviço (Etapa 2; Etapa 3 reusa):
 * o que é, o que recebe, para quem serve, preço com 90% OFF em destaque,
 * passo a passo do fluxo real e botão para o briefing. Sem promessa inventada.
 */
export default function PaginaDeVendas({
  pagina,
  precoConfiguradoCents = null,
}: {
  pagina: PaginaServico;
  /** Preço definido no painel para robô/curso; null = "valor a definir", não cobra. */
  precoConfiguradoCents?: number | null;
}) {
  const mensal = pagina.mensalCents ?? (pagina.precoTipo === "configuravel" ? precoConfiguradoCents ?? undefined : undefined);
  const assinatura = mensal !== undefined;
  return (
    <>
      <section className="dark-tech">
        <Container className="py-14 sm:py-20">
          <Link href="/servicos" className="text-sm font-semibold text-ciano hover:underline">← Todos os serviços</Link>
          <p className="animate-float-glow mt-6 inline-block rounded-full border border-ciano/40 px-3 py-1 font-mono-label text-xs uppercase text-ciano">
            {pagina.nome}
          </p>
          <h1 className="mt-4 max-w-3xl text-3xl font-semibold leading-tight sm:text-5xl">{pagina.chamada}</h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/75">{pagina.oQueE}</p>

          <div className="shine-tech glow-ciano mt-10 max-w-xl rounded-3xl border border-ciano/50 bg-navy-deep/80 p-6 sm:p-8">
            {assinatura ? (
              <>
                <p className="font-mono-label text-xs uppercase text-ciano">90% OFF no primeiro mês</p>
                <p className="mt-2 flex flex-wrap items-baseline gap-x-3">
                  <span className="text-4xl font-bold text-white sm:text-5xl">
                    {formatarReais(primeiroMesCents(mensal!))}
                  </span>
                  <span className="text-base text-white/70">no 1º mês</span>
                </p>
                <p className="mt-2 text-sm text-white/75">
                  Depois {formatarReais(mensal!)}/mês {pagina.unidade ?? ""}, no Pix Automático a partir do 2º mês.
                </p>
              </>
            ) : pagina.precoTipo === "percentual" ? (
              <>
                <p className="font-mono-label text-xs uppercase text-ciano">90% OFF na taxa de gestão do 1º mês</p>
                <p className="mt-2 flex flex-wrap items-baseline gap-x-3">
                  <span className="text-4xl font-bold text-white sm:text-5xl">20%</span>
                  <span className="text-base text-white/70">do valor investido em anúncios</span>
                </p>
                <p className="mt-2 text-sm text-white/75">
                  Exemplo: investindo R$ 600/mês em mídia, a gestão é R$ 120/mês — e no 1º mês você paga só
                  R$ 12 da taxa (90% OFF). A mídia é separada e paga por você, na sua conta de anúncio.
                </p>
              </>
            ) : pagina.precoTipo === "configuravel" ? (
              <>
                <p className="font-mono-label text-xs uppercase text-ciano">Valor a definir</p>
                <p className="mt-2 text-3xl font-bold text-white sm:text-4xl">Falar com a Vecorion</p>
                <p className="mt-2 text-sm text-white/75">
                  Você já pode enviar o briefing: ele fica registrado na sua conta e nada é cobrado enquanto o
                  valor não for definido. Definido o valor, vale o 90% OFF no primeiro mês.
                </p>
              </>
            ) : (
              <>
                <p className="font-mono-label text-xs uppercase text-ciano">Pacote fechado, sem mensalidade</p>
                <p className="mt-2 text-3xl font-bold text-white sm:text-4xl">Valor conforme o briefing</p>
                <p className="mt-2 text-sm text-white/75">
                  Você aprova o valor no card do pedido e paga no Pix antes da produção.
                </p>
              </>
            )}
            <div className="mt-6 flex flex-wrap gap-3">
              {pagina.comecar.map((c, i) => (
                <Link
                  key={c.href}
                  href={c.href}
                  className={
                    i === 0
                      ? "inline-flex items-center justify-center rounded-full bg-ciano px-6 py-3 text-sm font-bold text-navy-deep transition hover:-translate-y-0.5 hover:opacity-90"
                      : "inline-flex items-center justify-center rounded-full border border-ciano/50 px-6 py-3 text-sm font-semibold text-ciano transition hover:-translate-y-0.5 hover:bg-ciano/10"
                  }
                >
                  {c.label}
                </Link>
              ))}
            </div>
            <p className="mt-4 text-xs leading-relaxed text-white/60">{pagina.observacaoPreco}</p>
          </div>
        </Container>
      </section>

      <section className="py-12 sm:py-16">
        <Container>
          <div className="grid min-w-0 gap-10 lg:grid-cols-2">
            <Reveal>
              <h2 className="text-2xl font-semibold text-ink">O que você recebe</h2>
              <ul className="mt-6 flex flex-col gap-3">
                {pagina.recebe.map((item) => (
                  <li key={item} className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-4 text-sm text-ink shadow-sm">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy text-white">
                      <Check size={14} aria-hidden="true" />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={120}>
              <h2 className="text-2xl font-semibold text-ink">Para quem serve</h2>
              <ul className="mt-6 flex flex-col gap-3">
                {pagina.paraQuem.map((item) => (
                  <li key={item} className="card-tech rounded-2xl border border-line bg-surface p-4 text-sm leading-relaxed text-ink-soft shadow-sm">
                    {item}
                  </li>
                ))}
              </ul>
              <div className="mt-6 rounded-2xl bg-navy-deep p-5 text-sm leading-relaxed text-white/80">
                Dúvida antes de começar?{" "}
                <Link href="/contato" className="font-semibold text-ciano underline">Fale com a Vecorion</Link>{" "}
                ou veja as <Link href="/faq" className="font-semibold text-ciano underline">perguntas frequentes</Link>.
              </div>
            </Reveal>
          </div>
        </Container>
      </section>

      <section className="dark-tech py-12 sm:py-16">
        <Container>
          <Reveal>
            <h2 className="text-2xl font-semibold text-white">Como funciona, passo a passo</h2>
          </Reveal>
          <ol className="mt-8 grid min-w-0 gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {fluxoContratacao.map((passo, index) => (
              <li key={passo.titulo}>
                <Reveal delay={index * 90} className="h-full">
                  <div className="card-dark-tech h-full rounded-2xl border border-white/15 bg-white/5 p-5">
                    <span className="font-mono-label text-xs uppercase text-ciano">Passo {index + 1}</span>
                    <h3 className="mt-2 text-base font-semibold text-white">{passo.titulo}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-white/70">{passo.texto}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
          <div className="mt-10 flex flex-wrap gap-3">
            {pagina.comecar.map((c) => (
              <Link
                key={c.href}
                href={c.href}
                className="inline-flex items-center justify-center rounded-full bg-ciano px-6 py-3 text-sm font-bold text-navy-deep transition hover:-translate-y-0.5 hover:opacity-90"
              >
                {c.label}
              </Link>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}
