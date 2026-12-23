"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Smartphone } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * Botão de instalar o aplicativo (PWA) da tela atual. No Android/Chrome usa
 * o prompt oficial; no iPhone/iPad mostra o caminho do Safari (Compartilhar
 * → Adicionar à Tela de Início). Já instalado, não mostra nada.
 */
export default function InstalarAppButton({ nome }: { nome: string }) {
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [instaladoAgora, setInstaladoAgora] = useState(false);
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
  }, []);

  if (instalado) {
    return <p className="text-sm font-semibold text-ciano">Aplicativo já instalado neste aparelho.</p>;
  }
  if (prompt) {
    return (
      <button
        type="button"
        onClick={async () => {
          await prompt.prompt();
          await prompt.userChoice;
          setPrompt(null);
        }}
        className="inline-flex items-center gap-2 rounded-full bg-ciano px-6 py-3 text-sm font-bold text-navy-deep transition hover:-translate-y-0.5 hover:opacity-90"
      >
        <Smartphone size={17} aria-hidden="true" /> Instalar o aplicativo {nome}
      </button>
    );
  }
  return (
    <p className="max-w-md text-sm text-white/80">
      Para instalar: {ios
        ? "toque em Compartilhar no Safari e depois em “Adicionar à Tela de Início”."
        : "abra o menu do navegador e toque em “Instalar aplicativo” ou “Adicionar à tela inicial”."}{" "}
      Ele abre em tela cheia, com ícone próprio.
    </p>
  );
}
