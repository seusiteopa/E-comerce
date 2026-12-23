"use client";

import { useEffect, useState } from "react";

/**
 * Tela de abertura do aplicativo da loja: ao abrir pelo ícone instalado
 * (tela cheia), mostra o ícone da loja carregando e depois entra na loja,
 * igual ao app do sistema. No navegador comum não aparece.
 */
export default function AberturaLoja({ nome, iconeUrl }: { nome: string; iconeUrl: string | null }) {
  const [visivel, setVisivel] = useState(false);
  const [saindo, setSaindo] = useState(false);

  useEffect(() => {
    const instalado =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (!instalado) return;
    try {
      if (sessionStorage.getItem("vecorion-abertura-loja")) return;
      sessionStorage.setItem("vecorion-abertura-loja", "1");
    } catch {
      // sem sessionStorage, mostra mesmo assim uma vez
    }
    const raf = requestAnimationFrame(() => setVisivel(true));
    const t1 = setTimeout(() => setSaindo(true), 900);
    const t2 = setTimeout(() => setVisivel(false), 1250);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  if (!visivel) return null;
  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center gap-5 bg-[#0A0E17] text-white transition-opacity duration-300 ${saindo ? "opacity-0" : "opacity-100"}`}
    >
      {iconeUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={iconeUrl} alt="" className="h-28 w-28 animate-pulse rounded-[28px] object-contain shadow-2xl" />
      ) : (
        <div className="flex h-28 w-28 animate-pulse items-center justify-center rounded-[28px] bg-white/10 text-3xl font-bold text-ciano">
          {nome.slice(0, 2).toUpperCase()}
        </div>
      )}
      <p className="px-6 text-center text-xl font-semibold">{nome}</p>
      <div className="h-1.5 w-40 overflow-hidden rounded-full bg-white/15">
        <div className="h-full w-1/2 animate-pulse rounded-full bg-ciano" />
      </div>
    </div>
  );
}
