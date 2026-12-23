"use client";

import { useEffect, useState, useTransition } from "react";
import { getTestPrintLinkAction, getTestTicketLinesAction } from "@/actions/admin/impressao";
import {
  autoPrintOn,
  connectPrinter,
  connectedPrinterName,
  onPrinterChange,
  printLinesBluetooth,
  printLinesBrowser,
  printerConnected,
  setAutoPrint,
  webBluetoothSupported,
} from "@/lib/print/client";

/**
 * Configuração da impressora térmica Bluetooth na tela: conectar (Web
 * Bluetooth), impressão automática das duas vias (COZINHA + MOTOBOY) ao
 * chegar/confirmar pedido, teste de impressão e as limitações reais.
 */
export default function PrinterControls({ compact = false }: { compact?: boolean }) {
  const [connected, setConnected] = useState(false);
  const [name, setName] = useState<string | null>(null);
  const [auto, setAuto] = useState(false);
  const [supported, setSupported] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const sync = () => {
      setConnected(printerConnected());
      setName(connectedPrinterName());
      setAuto(autoPrintOn());
      setSupported(webBluetoothSupported());
    };
    sync();
    return onPrinterChange(sync);
  }, []);

  function run(task: () => Promise<void>, ok?: string) {
    setMessage(null);
    startTransition(async () => {
      try {
        await task();
        if (ok) setMessage(ok);
      } catch (err) {
        setMessage(err instanceof Error ? err.message : "Não foi possível concluir.");
      }
    });
  }

  const btn = "rounded-xl border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-paper disabled:opacity-40";

  return (
    <div className={compact ? "" : "rounded-2xl border border-line bg-paper p-4"}>
      <p className="text-sm font-semibold text-ink">
        Impressora térmica Bluetooth{" "}
        <span className="font-normal text-ink-soft">
          — {connected ? `conectada: ${name}` : supported ? "não conectada nesta tela" : "Bluetooth direto indisponível neste navegador"}
        </span>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className={btn}
          disabled={isPending || !supported}
          onClick={() => run(async () => { await connectPrinter(); }, "Impressora conectada.")}
        >
          {connected ? "Reconectar impressora" : "Conectar impressora"}
        </button>
        <button
          type="button"
          className={btn}
          aria-pressed={auto}
          onClick={() => {
            setAutoPrint(!auto);
            setMessage(
              !auto
                ? "Impressão automática ligada: pedido pago/confirmado imprime COZINHA + MOTOBOY na hora (deixe esta tela aberta)."
                : "Impressão automática desligada."
            );
          }}
        >
          {auto ? "Impressão automática: ligada" : "Ligar impressão automática"}
        </button>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          className={btn}
          disabled={isPending}
          onClick={() =>
            run(async () => {
              const r = await getTestTicketLinesAction();
              if (!r.success) throw new Error(r.error);
              if (!printerConnected()) await connectPrinter();
              await printLinesBluetooth(r.data.lines);
            }, "Teste enviado para a impressora Bluetooth.")
          }
        >
          Teste (Bluetooth)
        </button>
        <button
          type="button"
          className={btn}
          disabled={isPending}
          onClick={() =>
            run(async () => {
              const r = await getTestTicketLinesAction();
              if (!r.success) throw new Error(r.error);
              if (!printLinesBrowser(r.data.lines, "Teste de impressão")) {
                throw new Error("O navegador bloqueou a janela de impressão. Permita janelas para este site.");
              }
            })
          }
        >
          Teste (navegador)
        </button>
        <button
          type="button"
          className={btn}
          disabled={isPending}
          onClick={() =>
            run(async () => {
              const r = await getTestPrintLinkAction();
              if (!r.success) throw new Error(r.error);
              window.location.href = r.data.url;
            })
          }
        >
          Teste (app Thermer/RawBT)
        </button>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-ink-soft">
        Como funciona: com a impressora conectada e a impressão automática ligada, ao chegar/confirmar um pedido
        saem na hora as duas vias — <strong>COZINHA</strong> (itens do pedido; pode ir junto com o pedido) e{" "}
        <strong>MOTOBOY</strong> (endereço de entrega, pedido e dados do cliente). Cada via pode ser reimpressa
        separada no botão “Imprimir” do pedido. Limitações reais: Bluetooth direto só no Chrome (Android/computador)
        e com esta tela aberta; no iPhone/iPad e em outros navegadores, use a impressão pelo navegador ou o app
        Thermer/RawBT pareado com a impressora.
      </p>
      {message && <p role="status" className="mt-2 text-sm text-ink">{message}</p>}
    </div>
  );
}
