"use server";

import { z } from "zod";
import { requireStoreFinanceAdmin } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { createPixPayment, fetchPaymentStatus } from "@/lib/integrations/mercadopago";
import { applyInvoicePayment } from "@/lib/billing/invoice-service";
import { invoiceTitle } from "@/lib/billing/avulsa";
import { ActionResult, actionSuccess, actionError } from "@/lib/action-result";
import { logger } from "@/lib/logger";

const idSchema = z.string().uuid();

type InvoiceRow = { id: string; store_id: string; kind: string; description: string | null; amount_cents: number; status: string; pix_payment_id: string | null };

async function loadOwnInvoice(invoiceId: string): Promise<{ invoice: InvoiceRow } | { error: string }> {
  if (!idSchema.safeParse(invoiceId).success) return { error: "Dados inválidos." };
  let storeId: string;
  try {
    ({ store: { id: storeId } } = await requireStoreFinanceAdmin());
  } catch {
    return { error: "Acesso restrito ao dono da loja." };
  }
  const service = createSupabaseServiceClient();
  const { data } = await service
    .from("billing_invoices")
    .select("id, store_id, kind, description, amount_cents, status, pix_payment_id")
    .eq("id", invoiceId)
    .eq("store_id", storeId)
    .maybeSingle();
  if (!data) return { error: "Cobrança não encontrada." };
  return { invoice: data as InvoiceRow };
}

export interface InvoicePix {
  qrCode: string;
  qrCodeBase64: string;
}

/**
 * Gera o Pix da cobrança na hora, com a conta da plataforma. A chamada ao Mercado Pago é idempotente
 * (mesma referência = mesmo pagamento), então abrir a tela de novo mostra o mesmo QR code, sem cobrar em dobro.
 */
export async function generateInvoicePixAction(invoiceId: string): Promise<ActionResult<InvoicePix>> {
  const loaded = await loadOwnInvoice(invoiceId);
  if ("error" in loaded) return actionError(loaded.error);
  const { invoice } = loaded;
  if (invoice.status !== "aberta") return actionError("Esta cobrança não está mais em aberto.");

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return actionError("Sua conta precisa ter um e-mail para gerar o Pix.");

  try {
    const pix = await createPixPayment({
      orderId: `fatura:${invoice.id}`,
      totalAmount: invoice.amount_cents / 100,
      description: invoiceTitle(invoice).slice(0, 80),
      payerEmail: user.email,
    });
    await createSupabaseServiceClient().from("billing_invoices").update({ pix_payment_id: pix.paymentId, pix_qr_code: pix.qrCode }).eq("id", invoice.id);
    return actionSuccess({ qrCode: pix.qrCode, qrCodeBase64: pix.qrCodeBase64 });
  } catch (error) {
    logger.error("Falha ao gerar Pix da cobrança", { invoiceId, error: error instanceof Error ? error.message : String(error) });
    return actionError("Não foi possível gerar o Pix agora. Tente novamente em instantes.");
  }
}

/** Confere se a cobrança foi paga (consulta o Mercado Pago se o aviso automático ainda não chegou). */
export async function checkInvoicePaidAction(invoiceId: string): Promise<ActionResult<{ paid: boolean }>> {
  const loaded = await loadOwnInvoice(invoiceId);
  if ("error" in loaded) return actionError(loaded.error);
  const { invoice } = loaded;
  if (invoice.status === "paga") return actionSuccess({ paid: true });
  if (invoice.status !== "aberta" || !invoice.pix_payment_id) return actionSuccess({ paid: false });
  try {
    const result = await fetchPaymentStatus(invoice.pix_payment_id);
    if (result.status === "approved") {
      await applyInvoicePayment(`fatura:${invoice.id}`, "aprovado");
      return actionSuccess({ paid: true });
    }
  } catch (error) {
    logger.warn("Falha ao consultar o pagamento da cobrança", { invoiceId, error: error instanceof Error ? error.message : String(error) });
  }
  return actionSuccess({ paid: false });
}
