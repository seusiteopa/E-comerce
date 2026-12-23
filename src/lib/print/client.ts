"use client";

import { encodeEscPos } from "@/lib/print/escpos";
import { toPlainText, type Line } from "@/lib/print/ticket-format";

/**
 * Impressão no aparelho da loja/restaurante:
 * 1) Bluetooth direto (Web Bluetooth + ESC/POS) — Chrome no Android/desktop;
 * 2) pelo navegador (janela de cupom 58 mm) — alternativa no iOS e onde o
 *    Web Bluetooth não existe;
 * 3) app Thermer/RawBT (fluxo que já existia, via link do servidor).
 * A conexão Bluetooth vive nesta aba: para a impressão automática, deixe a
 * tela de pedidos aberta com a impressora conectada.
 */

export const AUTO_PRINT_KEY = "vecorion-impressao-automatica";
const PRINTED_KEY = "vecorion-pedidos-impressos";

// Serviços/características comuns de impressoras térmicas Bluetooth LE.
const PRINTER_SERVICES = [
  0x18f0, 0xff00, 0xffe0, 0xfff0, 0xae30,
  "49535343-fe7d-4ae5-8fa9-9fafd205e455",
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
];

interface BluetoothCharacteristicLike {
  properties: { write?: boolean; writeWithoutResponse?: boolean };
  writeValue: (value: BufferSource) => Promise<void>;
  writeValueWithoutResponse?: (value: BufferSource) => Promise<void>;
}
interface BluetoothDeviceLike {
  name?: string;
  gatt?: {
    connected: boolean;
    connect: () => Promise<{
      getPrimaryServices: () => Promise<
        { getCharacteristics: () => Promise<BluetoothCharacteristicLike[]> }[]
      >;
    }>;
  };
  addEventListener?: (type: string, cb: () => void) => void;
}

let characteristic: BluetoothCharacteristicLike | null = null;
let deviceName: string | null = null;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((cb) => cb());
}

export function onPrinterChange(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function webBluetoothSupported(): boolean {
  return typeof navigator !== "undefined" && "bluetooth" in navigator;
}

export function printerConnected(): boolean {
  return characteristic !== null;
}

export function connectedPrinterName(): string | null {
  return deviceName;
}

/** Pede a impressora ao usuário (gesto necessário) e guarda a conexão nesta aba. */
export async function connectPrinter(): Promise<string> {
  if (!webBluetoothSupported()) {
    throw new Error("Este navegador não tem Bluetooth direto (Web Bluetooth). Use o Chrome no Android ou imprima pelo navegador/app.");
  }
  const bluetooth = (navigator as unknown as {
    bluetooth: { requestDevice: (opts: unknown) => Promise<BluetoothDeviceLike> };
  }).bluetooth;
  const device = await bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: PRINTER_SERVICES,
  });
  if (!device.gatt) throw new Error("A impressora escolhida não aceitou conexão Bluetooth LE.");
  const server = await device.gatt.connect();
  const services = await server.getPrimaryServices();
  let found: BluetoothCharacteristicLike | null = null;
  for (const service of services) {
    const chars = await service.getCharacteristics().catch(() => []);
    found = chars.find((c) => c.properties.write || c.properties.writeWithoutResponse) ?? null;
    if (found) break;
  }
  if (!found) throw new Error("Não achei o canal de impressão dessa impressora. Tente pelo app (Thermer/RawBT) ou pelo navegador.");
  characteristic = found;
  deviceName = device.name ?? "Impressora Bluetooth";
  device.addEventListener?.("gattserverdisconnected", () => {
    characteristic = null;
    deviceName = null;
    notify();
  });
  notify();
  return deviceName;
}

/** Envia o cupom (ESC/POS) para a impressora Bluetooth conectada. */
export async function printLinesBluetooth(lines: Line[]): Promise<void> {
  if (!characteristic) throw new Error("Impressora não conectada nesta tela. Toque em “Conectar impressora”.");
  const data = encodeEscPos(lines);
  const CHUNK = 180;
  for (let i = 0; i < data.length; i += CHUNK) {
    const chunk = data.slice(i, i + CHUNK);
    if (characteristic.writeValueWithoutResponse && characteristic.properties.writeWithoutResponse) {
      await characteristic.writeValueWithoutResponse(chunk);
    } else {
      await characteristic.writeValue(chunk);
    }
    // Respiro para a impressora não perder bytes.
    await new Promise((r) => setTimeout(r, 30));
  }
}

/**
 * Imprime pelo navegador: janela com layout de cupom térmico (58 mm).
 * Sem gesto do usuário o navegador pode bloquear a janela — nesse caso
 * retorna false e a tela oferece o botão para tocar.
 */
export function printLinesBrowser(lines: Line[], title = "Cupom do pedido"): boolean {
  const win = window.open("", "_blank", "width=420,height=640");
  if (!win) return false;
  const escape = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const html = lines
    .map((l) => {
      const align = l.align ?? "left";
      const weight = l.bold ? "700" : "400";
      return `<div style="text-align:${align};font-weight:${weight}">${escape(l.text) || "&nbsp;"}</div>`;
    })
    .join("");
  win.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${escape(title)}</title>
<style>
@page { size: 58mm auto; margin: 2mm; }
body { font-family: "Courier New", monospace; font-size: 12px; line-height: 1.35; width: 54mm; margin: 0 auto; color: #000; }
div { white-space: pre-wrap; word-break: break-word; }
</style></head><body>${html}
<script>window.onload = function(){ window.print(); };</script>
</body></html>`);
  win.document.close();
  return true;
}

export function plainTextOf(lines: Line[]): string {
  return toPlainText(lines);
}

/** Impressão automática ligada/desligada (preferência deste aparelho). */
export function autoPrintOn(): boolean {
  try {
    return localStorage.getItem(AUTO_PRINT_KEY) === "1";
  } catch {
    return false;
  }
}

export function setAutoPrint(on: boolean) {
  try {
    localStorage.setItem(AUTO_PRINT_KEY, on ? "1" : "0");
  } catch {
    /* sem armazenamento: vale só nesta tela */
  }
  notify();
}

/** Evita imprimir o mesmo pedido duas vezes na automática (reimprimir é manual). */
export function alreadyAutoPrinted(orderId: string): boolean {
  try {
    const ids = JSON.parse(localStorage.getItem(PRINTED_KEY) ?? "[]") as string[];
    return ids.includes(orderId);
  } catch {
    return false;
  }
}

export function markAutoPrinted(orderId: string) {
  try {
    const ids = JSON.parse(localStorage.getItem(PRINTED_KEY) ?? "[]") as string[];
    localStorage.setItem(PRINTED_KEY, JSON.stringify([...ids.filter((i) => i !== orderId), orderId].slice(-200)));
  } catch {
    /* segue sem registro */
  }
}
