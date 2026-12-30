"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * Botão principal "Baixar aplicativo" da loja: instalação PWA direta pelo
 * navegador (igual ao sistema mototáxi), sem baixar APK e sem aviso de
 * aplicativo nocivo/pacote. O manifest da loja já está nesta página, então
 * o prompt oficial instala o aplicativo desta loja. APK, quando existe,
 * fica só como opção secundária abaixo.
 */
export default function InstalarPwaLoja({ nome, apkUrl }: { nome: string; apkUrl: string | null }) {
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [instaladoAgora, setInstaladoAgora] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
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

  if (jaInstalado || instaladoAgora) return null;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-4">
      <button
        type="button"
        onClick={async () => {
          if (prompt) {
            await prompt.prompt();
            const escolha = await prompt.userChoice;
            setPrompt(null);
            if (escolha.outcome === "accepted") setInstaladoAgora(true);
            else setAviso("Instalação cancelada. Você pode baixar depois pelo mesmo botão.");
          } else {
            setAviso(
              ios
                ? "No iPhone: toque em Compartilhar e depois em “Adicionar à Tela de Início”."
                : "No Chrome do celular: toque nos três pontinhos (⋮) e em “Instalar aplicativo” ou “Adicionar à tela inicial”."
            );
          }
        }}
        className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-navy px-5 py-3 text-center text-base font-bold text-white shadow-lg"
      >
        📱 Baixar aplicativo da {nome}
      </button>
      <p className="mt-1 text-center text-xs text-ink-soft">
        Instala direto pelo navegador, sem Play Store e sem arquivo. Abre em tela cheia, com ícone próprio.
      </p>
      {aviso && (
        <p role="status" className="mt-1 text-center text-xs font-semibold text-navy">
          {aviso}
        </p>
      )}
      {apkUrl && (
        <p className="mt-1 text-center text-xs text-ink-soft">
          Prefere o arquivo?{" "}
          <a href={apkUrl} download className="font-semibold underline">
            Baixar APK (opcional)
          </a>{" "}
          — o Android pode mostrar aviso de segurança nesse caminho.
        </p>
      )}
    </div>
  );
}
