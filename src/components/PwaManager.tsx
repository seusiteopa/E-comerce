"use client";

import { useEffect, useState } from "react";
import { deveAbrirForaDoAppInstalado } from "@/lib/apps/aplicativos";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * Registra o service worker, avisa quando há uma versão nova pronta
 * (com botão pra atualizar sem perder o que a pessoa está fazendo) e
 * mostra um botão discreto de "Instalar aplicativo" quando o navegador
 * sinaliza que a instalação é possível (Chrome/Edge/Samsung Internet no
 * Android; Safari/iOS não dispara esse evento — lá a instalação continua
 * sendo via "Adicionar à Tela de Início" no menu de compartilhar).
 */
export default function PwaManager() {
  const [updateReady, setUpdateReady] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    let refreshing = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });

    navigator.serviceWorker.register("/sw.js").then((registration) => {
      if (registration.waiting) setUpdateReady(true);

      registration.addEventListener("updatefound", () => {
        const newWorker = registration.installing;
        if (!newWorker) return;
        newWorker.addEventListener("statechange", () => {
          if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
            setUpdateReady(true);
          }
        });
      });
    }).catch(() => {});
  }, []);

  // Trava anti-captura: dentro de um aplicativo instalado (tela cheia),
  // link para fora da área dele nunca navega por dentro — a navegação
  // interna do Next furaria o escopo do manifest e a loja abriria dentro
  // do app do sistema. Vale de qualquer tela (conta, painel, home,
  // vitrine, outra loja) e também para link target="_blank", que o
  // aplicativo antigo de escopo "/" ainda capturava. Abrindo fora, o
  // Android entrega para o aplicativo da própria loja, se a pessoa tiver,
  // ou para o navegador — nunca para o app do sistema.
  useEffect(() => {
    const aoClicar = (event: MouseEvent) => {
      const instalado =
        window.matchMedia("(display-mode: standalone)").matches ||
        (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
      if (!instalado || event.defaultPrevented) return;
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as HTMLElement).closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.hasAttribute("download")) return;
      let destino: URL;
      try {
        destino = new URL(link.href, window.location.href);
      } catch {
        return;
      }
      if (destino.origin !== window.location.origin) return;
      if (destino.pathname === window.location.pathname && destino.hash) return;
      if (!deveAbrirForaDoAppInstalado(window.location.pathname, destino.pathname)) return;
      event.preventDefault();
      event.stopPropagation();
      window.open(destino.href, "_blank", "noopener,noreferrer");
    };
    document.addEventListener("click", aoClicar, true);
    return () => document.removeEventListener("click", aoClicar, true);
  }, []);

  useEffect(() => {
    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      // Só oferece instalar nas áreas de aplicativo (conta/sistema, loja
      // modelo ou com app assinado, tela do app) — visitante comprando na
      // web não é interrompido.
      const path = window.location.pathname;
      const areaDeApp =
        path.startsWith("/conta") || path.startsWith("/admin") ||
        path.startsWith("/plataforma") || path.startsWith("/parceiro") ||
        path.startsWith("/app/") ||
        // Loja pública já tem o botão principal "Baixar aplicativo"
        // (InstalarPwaLoja); aqui só o painel da loja (app do sistema).
        /^\/lojas\/[a-z0-9-]+\/admin(\/|$)/.test(path);
      if (areaDeApp) setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  async function handleUpdate() {
    const registration = await navigator.serviceWorker.getRegistration();
    registration?.waiting?.postMessage("SKIP_WAITING");
    setUpdateReady(false);
  }

  async function handleInstall() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  }

  return (
    <>
      {updateReady && (
        <div className="fixed inset-x-4 bottom-4 z-50 flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-lg sm:inset-x-auto sm:right-4 sm:w-80">
          <p className="text-sm text-ink">Nova versão disponível.</p>
          <button
            type="button"
            onClick={handleUpdate}
            className="shrink-0 rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-white"
          >
            Atualizar
          </button>
        </div>
      )}

      {installPrompt && !installed && (
        <div className="fixed inset-x-4 bottom-4 z-50 flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-lg sm:inset-x-auto sm:left-4 sm:w-80">
          <p className="text-sm text-ink">Instalar como aplicativo, em tela cheia?</p>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() => setInstallPrompt(null)}
              className="rounded-lg px-2 py-1.5 text-xs font-medium text-ink-soft"
            >
              Agora não
            </button>
            <button
              type="button"
              onClick={handleInstall}
              className="rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-white"
            >
              Instalar
            </button>
          </div>
        </div>
      )}
    </>
  );
}
