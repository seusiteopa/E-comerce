"use client";

import Link from "next/link";

/**
 * Erro amigável (Etapa 6 — acabamento): em vez da tela padrão, explica em
 * pt-BR, oferece tentar de novo e voltar, sem expor detalhe técnico.
 */
export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main id="conteudo-principal" className="mx-auto flex min-h-[60vh] w-full max-w-3xl items-center px-5 py-16">
      <div className="dark-tech animate-fade-slide w-full rounded-3xl p-8 text-center text-white sm:p-10">
        <p className="font-mono-label text-xs uppercase text-ciano">Ops</p>
        <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">Algo não carregou por aqui</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-white/80">
          Pode ter sido uma falha passageira de conexão. Tente de novo — se continuar, volte para a
          página inicial ou fale com a Vecorion pelo WhatsApp.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center justify-center rounded-full bg-ciano px-5 py-2.5 text-sm font-semibold text-navy-deep transition hover:opacity-90"
          >
            Tentar de novo
          </button>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-full border border-white/30 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            Voltar para o início
          </Link>
        </div>
      </div>
    </main>
  );
}
