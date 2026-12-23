"use client";

import { getTicketLinesAction } from "@/actions/admin/impressao";
import {
  alreadyAutoPrinted,
  autoPrintOn,
  markAutoPrinted,
  printLinesBluetooth,
  printLinesBrowser,
  printerConnected,
} from "@/lib/print/client";

/**
 * Impressão automática das duas vias (COZINHA + MOTOBOY) quando o pedido
 * chega (pago) ou é confirmado: Bluetooth direto se a impressora estiver
 * conectada nesta tela; senão, janela de impressão do navegador.
 * Retorna o que aconteceu para a tela avisar com honestidade.
 */
export async function autoPrintOrder(
  orderId: string
): Promise<"impresso-bluetooth" | "impresso-navegador" | "bloqueado" | "desligado" | "ja-impresso" | "erro"> {
  if (!autoPrintOn()) return "desligado";
  if (alreadyAutoPrinted(orderId)) return "ja-impresso";
  const result = await getTicketLinesAction(orderId, "ambas");
  if (!result.success) return "erro";
  try {
    if (printerConnected()) {
      await printLinesBluetooth(result.data.lines);
      markAutoPrinted(orderId);
      return "impresso-bluetooth";
    }
    const abriu = printLinesBrowser(result.data.lines);
    if (!abriu) return "bloqueado";
    markAutoPrinted(orderId);
    return "impresso-navegador";
  } catch {
    return "erro";
  }
}
