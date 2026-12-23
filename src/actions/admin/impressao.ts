"use server";

import { requireStoreAdmin } from "@/lib/auth";
import { requirePlatformAdmin } from "@/lib/platform";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getRequestOrigin } from "@/lib/store/current";
import { signToken } from "@/lib/crypto";
import { buildTicketLines, testTicketLines, toPlainText, type Line, type ViaImpressao } from "@/lib/print/ticket";
import { ActionResult, actionSuccess, actionError } from "@/lib/action-result";

/**
 * Impressão do pedido/etiqueta (vias COZINHA e MOTOBOY):
 * - app Thermer/RawBT (fluxo existente, link que abre o app já com o cupom);
 * - Bluetooth direto (Web Bluetooth/ESC/POS) e pelo navegador, que recebem
 *   as linhas do cupom desta ação.
 */

function viaValida(via: string): ViaImpressao {
  return via === "cozinha" || via === "motoboy" ? via : "ambas";
}

async function storeContext() {
  const { store } = await requireStoreAdmin();
  const supabase = await createSupabaseServerClient();
  const { data: storeRow } = await supabase
    .from("stores")
    .select("name, printer_app")
    .eq("id", store.id)
    .maybeSingle();
  return { store, supabase, storeRow };
}

/** Link que abre o app de impressão escolhido (Thermer ou RawBT) com as vias pedidas. */
export async function getPrintLinkAction(
  orderId: string,
  via: string = "ambas"
): Promise<ActionResult<{ url: string }>> {
  let ctx;
  try {
    ctx = await storeContext();
  } catch {
    return actionError("Acesso restrito ao painel administrativo.");
  }
  const v = viaValida(via);
  const lines = await buildTicketLines(orderId, ctx.store.id, ctx.supabase, v);
  if (!lines) return actionError("Pedido não encontrado.");

  if (ctx.storeRow?.printer_app === "rawbt") {
    const base64 = Buffer.from(toPlainText(lines), "utf8").toString("base64");
    return actionSuccess({ url: `rawbt:base64,${base64}` });
  }
  const origin = await getRequestOrigin();
  const token = signToken(`print:${ctx.store.id}:${orderId}`, 10 * 60);
  return actionSuccess({ url: `my.bluetoothprint.scheme://${origin}/api/impressao/${orderId}?t=${token}&via=${v}` });
}

/** Linhas do cupom para Bluetooth direto (ESC/POS) ou impressão pelo navegador. */
export async function getTicketLinesAction(
  orderId: string,
  via: string = "ambas"
): Promise<ActionResult<{ lines: Line[] }>> {
  let ctx;
  try {
    ctx = await storeContext();
  } catch {
    return actionError("Acesso restrito ao painel administrativo.");
  }
  const lines = await buildTicketLines(orderId, ctx.store.id, ctx.supabase, viaValida(via));
  if (!lines) return actionError("Pedido não encontrado.");
  return actionSuccess({ lines });
}

/** Loja para o cupom de teste (dono da loja ou admin da plataforma). */
async function testStoreInfo(): Promise<{ storeId: string; name: string; printerApp: string } | null> {
  try {
    const ctx = await storeContext();
    return {
      storeId: ctx.store.id,
      name: ctx.storeRow?.name ?? "Minha loja",
      printerApp: ctx.storeRow?.printer_app ?? "thermer",
    };
  } catch {
    try {
      await requirePlatformAdmin();
      return { storeId: "plataforma", name: "Vecorion", printerApp: "thermer" };
    } catch {
      return null;
    }
  }
}

/** Cupom de teste para Bluetooth direto / navegador. */
export async function getTestTicketLinesAction(): Promise<ActionResult<{ lines: Line[] }>> {
  const info = await testStoreInfo();
  if (!info) return actionError("Acesso restrito ao painel administrativo.");
  return actionSuccess({ lines: testTicketLines(info.name) });
}

/** Link do cupom de teste no app de impressão escolhido. */
export async function getTestPrintLinkAction(): Promise<ActionResult<{ url: string }>> {
  const info = await testStoreInfo();
  if (!info) return actionError("Acesso restrito ao painel administrativo.");
  const lines = testTicketLines(info.name);
  if (info.printerApp === "rawbt") {
    const base64 = Buffer.from(toPlainText(lines), "utf8").toString("base64");
    return actionSuccess({ url: `rawbt:base64,${base64}` });
  }
  const origin = await getRequestOrigin();
  const token = signToken(`print-teste:${info.storeId}:${encodeURIComponent(info.name)}`, 10 * 60);
  return actionSuccess({ url: `my.bluetoothprint.scheme://${origin}/api/impressao/teste?t=${token}` });
}
