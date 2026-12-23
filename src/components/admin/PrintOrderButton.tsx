"use client";

import { useState, useTransition } from "react";
import { getPrintLinkAction, getTicketLinesAction } from "@/actions/admin/impressao";
import {
  connectPrinter,
  printLinesBluetooth,
  printLinesBrowser,
  printerConnected,
  webBluetoothSupported,
} from "@/lib/print/client";
import type { ViaImpressao } from "@/lib/print/ticket-format";

type Metodo = "app" | "bluetooth" | "navegador";

/**
 * Imprimir pedido/etiqueta: vias COZINHA e MOTOBOY juntas ou cada uma
 * separada (reimprimir), pelo app da impressora (Thermer/RawBT, fluxo
 * existente), Bluetooth direto (Web Bluetooth/ESC/POS) ou pelo navegador.
 */
export default function PrintOrderButton({ orderId, compact = false }: { orderId: string; compact?: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function imprimir(metodo: Metodo, via: ViaImpressao) {
    setError(null);
    setOk(null);
    startTransition(async () => {
      try {
        if (metodo === "app") {
          const result = await getPrintLinkAction(orderId, via);
          if (result.success) window.location.href = result.data.url;
          else setError(result.error);
          return;
        }
        const result = await getTicketLinesAction(orderId, via);
        if (!result.success) return setError(result.error);
        if (metodo === "bluetooth") {
          if (!printerConnected()) await connectPrinter();
          await printLinesBluetooth(result.data.lines);
          setOk("Enviado para a impressora Bluetooth.");
        } else {
          const abriu = printLinesBrowser(result.data.lines);
          if (!abriu) setError("O navegador bloqueou a janela de impressão. Permita janelas para este site e tente de novo.");
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Não foi possível imprimir agora.");
      }
    });
  }

  const item = "block w-full px-4 py-2 text-left text-sm text-ink hover:bg-paper disabled:opacity-40";
  return (
    <span className="inline-flex flex-col items-start">
      <details className="relative">
        <summary
          className={`cursor-pointer list-none rounded-xl font-semibold ${
            compact
              ? "px-3 py-1.5 text-sm text-navy hover:bg-paper"
              : "bg-navy px-5 py-2.5 text-sm text-white hover:opacity-90"
          }`}
          aria-label="Opções de impressão do pedido"
        >
          {isPending ? "Preparando..." : "Imprimir ▾"}
        </summary>
        <div className="absolute right-0 z-30 mt-1 w-72 overflow-hidden rounded-2xl border border-line bg-surface py-1 shadow-lg">
          <p className="px-4 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-ink-soft">
            Duas vias: COZINHA + MOTOBOY
          </p>
          <button type="button" className={item} disabled={isPending} onClick={() => imprimir("app", "ambas")}>
            App da impressora (Thermer/RawBT)
          </button>
          <button type="button" className={item} disabled={isPending} onClick={() => imprimir("bluetooth", "ambas")}>
            Bluetooth direto{webBluetoothSupported() ? "" : " (não neste navegador)"}
          </button>
          <button type="button" className={item} disabled={isPending} onClick={() => imprimir("navegador", "ambas")}>
            Pelo navegador (cupom 58 mm)
          </button>
          <p className="px-4 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-ink-soft">
            Reimprimir uma via
          </p>
          <button type="button" className={item} disabled={isPending} onClick={() => imprimir("bluetooth", "cozinha")}>
            Só COZINHA (Bluetooth)
          </button>
          <button type="button" className={item} disabled={isPending} onClick={() => imprimir("bluetooth", "motoboy")}>
            Só MOTOBOY (Bluetooth)
          </button>
          <button type="button" className={item} disabled={isPending} onClick={() => imprimir("navegador", "cozinha")}>
            Só COZINHA (navegador)
          </button>
          <button type="button" className={item} disabled={isPending} onClick={() => imprimir("navegador", "motoboy")}>
            Só MOTOBOY (navegador)
          </button>
          <button type="button" className={item} disabled={isPending} onClick={() => imprimir("app", "cozinha")}>
            Só COZINHA (app)
          </button>
          <button type="button" className={item} disabled={isPending} onClick={() => imprimir("app", "motoboy")}>
            Só MOTOBOY (app)
          </button>
        </div>
      </details>
      {ok && <span role="status" className="mt-1 text-xs text-status-success">{ok}</span>}
      {error && <span role="alert" className="mt-1 max-w-64 text-xs text-status-danger">{error}</span>}
    </span>
  );
}
