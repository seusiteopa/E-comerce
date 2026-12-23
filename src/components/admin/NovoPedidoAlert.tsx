"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { listPaidOrderIdsAction } from "@/actions/admin/pedidos-novos";
import { autoPrintOrder } from "@/lib/print/auto";

const STORAGE_KEY = "vecorion-som-pedidos";
const CHECK_EVERY_MS = 15000;

function playChime() {
  try {
    const audio = new Audio("/sons/novo-pedido.wav");
    void audio.play().catch(() => undefined);
  } catch {
    // sem suporte a áudio: o aviso visual continua
  }
}

/**
 * Avisa, com som, quando aparece pedido pago que ainda não estava na tela.
 * Compara por id (e não por data), porque um pedido de Pix pode ser pago depois de criado.
 */
export default function NovoPedidoAlert({ knownPaidIds }: { knownPaidIds: string[] }) {
  const router = useRouter();
  const [soundOn, setSoundOn] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [pendingPrint, setPendingPrint] = useState<string[]>([]);
  const seen = useRef(new Set(knownPaidIds));
  const soundRef = useRef(false);

  useEffect(() => {
    soundRef.current = localStorage.getItem(STORAGE_KEY) === "1";
    setSoundOn(soundRef.current);
  }, []);

  useEffect(() => {
    let active = true;
    async function check() {
      const result = await listPaidOrderIdsAction();
      if (!active || !result.success) return;
      const fresh = result.data.ids.filter((id) => !seen.current.has(id));
      if (fresh.length === 0) return;
      fresh.forEach((id) => seen.current.add(id));
      if (soundRef.current) playChime();
      setBanner(fresh.length === 1 ? "Novo pedido pago!" : `${fresh.length} novos pedidos pagos!`);
      // Impressão automática: COZINHA + MOTOBOY na hora, se estiver ligada.
      for (const id of fresh) {
        const resultado = await autoPrintOrder(id);
        if (!active) return;
        if (resultado === "impresso-bluetooth" || resultado === "impresso-navegador") {
          setBanner("Novo pedido pago — vias COZINHA e MOTOBOY impressas.");
        } else if (resultado === "bloqueado" || resultado === "erro") {
          setPendingPrint((prev) => [...prev, id]);
          setBanner("Novo pedido pago — toque em “Imprimir agora” para sair as vias COZINHA e MOTOBOY.");
        }
      }
      router.refresh();
    }
    const id = window.setInterval(check, CHECK_EVERY_MS);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [router]);

  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4">
      <div className="min-w-0">
        {banner ? (
          <p role="status" className="text-sm font-semibold text-navy">{banner}</p>
        ) : (
          <p className="text-sm text-ink-soft">Os pedidos pagos avisam aqui com som.</p>
        )}
      </div>
      {pendingPrint.length > 0 && (
        <button
          type="button"
          className="shrink-0 rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
          onClick={async () => {
            const ids = pendingPrint;
            setPendingPrint([]);
            for (const id of ids) {
              const { markAutoPrinted } = await import("@/lib/print/client");
              // Toque do usuário libera a janela do navegador; limpa a marca para imprimir.
              const resultado = await autoPrintOrder(id);
              if (resultado === "bloqueado" || resultado === "erro") {
                setPendingPrint((prev) => [...prev, id]);
              } else {
                markAutoPrinted(id);
                setBanner("Vias COZINHA e MOTOBOY impressas.");
              }
            }
          }}
        >
          Imprimir agora ({pendingPrint.length})
        </button>
      )}
      <button
        type="button"
        onClick={() => {
          const next = !soundRef.current;
          soundRef.current = next;
          localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
          setSoundOn(next);
          if (next) playChime(); // o toque no botão libera o som no navegador
        }}
        className="shrink-0 rounded-xl border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-paper"
      >
        {soundOn ? "Som ligado" : "Ativar som dos pedidos"}
      </button>
    </div>
  );
}
