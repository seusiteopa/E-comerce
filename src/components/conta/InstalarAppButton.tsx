"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Download, Smartphone } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * Botão grande "Baixar / instalar aplicativo", sempre visível.
 *
 * - Sem `href`: instala o aplicativo da tela atual. No Chrome/Android usa o
 *   prompt oficial (beforeinstallprompt) quando o navegador oferece.
 * - Com `href`: leva para a página do aplicativo/loja (é lá que o manifest
 *   dele está, então é lá que o navegador oferece a instalação) — o prompt
 *   da tela atual instalaria outro aplicativo (o do sistema), por isso aqui
 *   o botão é um link, nunca o prompt. Abre FORA (target _blank): nenhuma
 *   loja abre dentro do aplicativo do sistema — loja é no navegador ou no
 *   aplicativo próprio dela. Sem isso, a navegação interna do Next
 *   capturaria a loja dentro do PWA do sistema, furando o escopo /conta.
 *
 * Quando o navegador não oferece o prompt, o passo a passo manual fica
 * sempre visível logo abaixo do botão (nunca escondido): Chrome Android
 * três pontinhos → Instalar aplicativo/Adicionar à tela inicial; iPhone
 * Compartilhar → Adicionar à Tela de Início. Já instalado, avisa.
 */
export default function InstalarAppButton({
  nome,
  href,
  claro = false,
}: {
  nome: string;
  href?: string;
  /** true em card claro (fundo branco); padrão é card escuro. */
  claro?: boolean;
}) {
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [instaladoAgora, setInstaladoAgora] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  // Já aberto como aplicativo instalado / aparelho iOS (leitura do navegador).
  const jaInstalado = useSyncExternalStore(
    () => () => undefined,
    () =>
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true,
    () => false
  );
  const ios = useSyncExternalStore(
    () => () => undefined,
    () => /iphone|ipad|ipod/i.test(window.navigator.userAgent),
    () => false
  );
  const instalado = jaInstalado || instaladoAgora;

  useEffect(() => {
    if (href) return; // prompt desta tela é de outro aplicativo
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstaladoAgora(true);
      setPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [href]);

  const texto = claro ? "text-ink-soft" : "text-white/85";
  const caixa = claro
    ? "border-line bg-paper text-ink"
    : "border-white/15 bg-white/5 text-white";
  const btnGrande =
    "flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-ciano px-6 py-4 text-center text-base font-extrabold text-navy-deep shadow-lg transition hover:-translate-y-0.5 hover:opacity-90 sm:w-auto sm:min-w-72";

  if (instalado && !href) {
    return (
      <p className={`text-sm font-semibold ${claro ? "text-navy" : "text-ciano"}`}>
        Aplicativo {nome} já instalado neste aparelho.
      </p>
    );
  }

  const passos = ios
    ? [
        "Se já tinha um ícone antigo deste aplicativo na tela, apague ele antes (ele pode abrir no lugar errado).",
        href ? "Toque no botão acima para abrir a página do aplicativo." : "Abra esta página no Safari.",
        "Toque em Compartilhar (o quadradinho com a seta para cima).",
        "Toque em “Adicionar à Tela de Início” e confirme em “Adicionar”.",
      ]
    : [
        "Se já tinha um ícone antigo deste aplicativo na tela, apague/desinstale ele antes (ele pode abrir no lugar errado).",
        href
          ? "Toque no botão acima para abrir a página do aplicativo."
          : "Se o botão acima não abrir a instalação, siga os passos abaixo.",
        "No Chrome do celular, toque nos três pontinhos (⋮) no canto de cima.",
        "Toque em “Instalar aplicativo” — se não aparecer, toque em “Adicionar à tela inicial”.",
        "Confirme em “Instalar”/“Adicionar”. O ícone aparece na tela do celular, igual a um aplicativo de verdade.",
      ];

  return (
    <div className="flex w-full flex-col items-stretch gap-3 sm:items-start">
      {href ? (
        <Link href={href} target="_blank" rel="noopener noreferrer" className={btnGrande}>
          <Download size={20} aria-hidden="true" /> Baixar / instalar aplicativo
        </Link>
      ) : (
        <button
          type="button"
          onClick={async () => {
            if (prompt) {
              await prompt.prompt();
              const escolha = await prompt.userChoice;
              setPrompt(null);
              if (escolha.outcome !== "accepted") {
                setAviso("Instalação cancelada. Você pode instalar depois pelo passo a passo abaixo.");
              }
            } else {
              setAviso(
                ios
                  ? "Neste aparelho a instalação é pelo Safari: siga o passo a passo abaixo."
                  : "O navegador não ofereceu a instalação automática agora. Siga o passo a passo abaixo — é rapidinho."
              );
            }
          }}
          className={btnGrande}
        >
          <Download size={20} aria-hidden="true" /> Baixar / instalar aplicativo
        </button>
      )}
      <p className={`text-sm ${texto}`}>
        <Smartphone size={15} aria-hidden="true" className="mr-1 inline" />
        {nome} no celular, em tela cheia e com ícone próprio. Instala direto pelo navegador, sem arquivo e sem aviso de aplicativo nocivo. <strong>Grátis por enquanto.</strong>
      </p>
      {aviso && (
        <p role="status" className={`text-sm font-semibold ${claro ? "text-navy" : "text-ciano"}`}>
          {aviso}
        </p>
      )}
      <div className={`w-full max-w-xl rounded-2xl border p-4 ${caixa}`}>
        <p className="text-sm font-bold">Como baixar / instalar (passo a passo)</p>
        <ol className="mt-2 flex list-none flex-col gap-2">
          {passos.map((passo, i) => (
            <li key={passo} className="flex items-start gap-3 text-sm">
              <span
                aria-hidden="true"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ciano text-sm font-extrabold text-navy-deep"
              >
                {i + 1}
              </span>
              <span className="pt-0.5">{passo}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
