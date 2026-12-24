import "server-only";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { sendTransactionalEmail } from "@/lib/integrations/email";
import { generateDigitalDownloadLink } from "@/lib/integrations/storage/digital-delivery";
import { createOrderClaimToken } from "@/lib/store/customer";
import { nextOrderStatusOnPaymentApproved, nextOrderStatusOnPaymentRejected } from "@/domain/pedido/regras";
import { logger } from "@/lib/logger";
import { formatCurrency } from "@/lib/format";
import { PaymentStatus } from "@/types";

/**
 * Aplica, em sequência, as automações definidas na Etapa 4 (Seção 7) para
 * quando um pagamento é aprovado:
 *  1. Atualiza status do pedido e do pagamento
 *  2. Decrementa estoque de itens físicos (só agora — decisão confirmada:
 *     sem reserva prévia, sem expiração de pedido)
 *  3. Gera link de download para itens digitais
 *  4. Dispara e-mail de confirmação via Brevo
 *
 * Chamado exclusivamente pelo webhook do Mercado Pago, depois que a
 * assinatura já foi validada e a idempotência já foi checada.
 */
export async function applyPaymentStatusUpdate(
  orderId: string,
  newStatus: PaymentStatus,
  options: { skipEmail?: boolean } = {}
): Promise<void> {
  const supabase = createSupabaseServiceClient();

  const { data: order, error: orderFetchError } = await supabase
    .from("orders")
    .select("*, profiles(full_name), order_items(*)")
    .eq("id", orderId)
    .single();

  if (orderFetchError || !order) {
    logger.error("Pedido não encontrado ao processar atualização de pagamento", { orderId });
    throw new Error(`Pedido ${orderId} não encontrado.`);
  }

  // Só conta uma vez: se o pagamento já estava aprovado, avisos repetidos não somam de novo.
  const { data: currentPayment } = await supabase.from("payments").select("status").eq("order_id", orderId).maybeSingle();
  const wasApproved = currentPayment?.status === "aprovado";

  await supabase.from("payments").update({ status: newStatus, updated_at: new Date().toISOString() }).eq("order_id", orderId);

  if (newStatus === "aprovado") {
    await handleApproved(supabase, order, orderId, options.skipEmail ?? false);
    if (!wasApproved) {
      // Histórico da loja: soma a venda no dia (horário de Brasília). Não bloqueia a venda.
      try {
        const day = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
        await supabase.rpc("increment_store_metric", {
          p_store_id: order.store_id,
          p_day: day,
          p_revenue_cents: Math.round(Number(order.total) * 100),
        });
      } catch {
        // histórico é complementar; a venda já está confirmada
      }
    }
    // Fidelidade: marco de compras pagas gera cupom de uso único (não bloqueia a venda).
    try {
      const { createSupabaseServiceClient } = await import("@/lib/supabase/service");
      const { grantLoyaltyReward } = await import("@/lib/loyalty/service");
      const service = createSupabaseServiceClient();
      const { data: storeRow } = await service.from("stores").select("name").eq("id", order.store_id).maybeSingle();
      if (order.profile_id && !wasApproved) {
        await grantLoyaltyReward({
          storeId: order.store_id,
          profileId: order.profile_id,
          payerEmail: order.payer_email ?? null,
          storeName: storeRow?.name ?? "loja",
        });
      }
    } catch {
      // a venda já está confirmada; a fidelidade é tentada de novo na próxima compra
    }
    // Funil/aba de dados: compra paga (uma vez só, mesmo com webhook repetido).
    if (!wasApproved) {
      const { recordPlatformEvent } = await import("@/lib/analytics/record");
      await recordPlatformEvent({
        event: "compra",
        userId: order.profile_id ?? null,
        storeId: order.store_id,
        metadata: { total_cents: Math.round(Number(order.total) * 100) },
      }).catch(() => undefined);
    }
    // Aviso de pedido pago para os aparelhos da loja. Não bloqueia o pedido se falhar.
    const { sendStorePush } = await import("@/lib/push/send");
    await sendStorePush(order.store_id, {
      title: "Novo pedido pago",
      body: `${order.customer_name ?? order.profiles?.full_name ?? "Cliente"} · R$ ${Number(order.total).toFixed(2).replace(".", ",")}`,
      url: "/admin/pedidos",
    }).catch(() => undefined);
  } else if (newStatus === "recusado" || newStatus === "cancelado") {
    await supabase
      .from("orders")
      .update({ status: nextOrderStatusOnPaymentRejected(), updated_at: new Date().toISOString() })
      .eq("id", orderId);
  }
  // "pendente" e "reembolsado" não disparam automação adicional nesta versão.
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function handleApproved(supabase: any, order: any, orderId: string, skipEmail: boolean) {
  await supabase
    .from("orders")
    .update({ status: nextOrderStatusOnPaymentApproved(), updated_at: new Date().toISOString() })
    .eq("id", orderId);

  // Decremento de estoque — só para itens físicos, só agora que o
  // pagamento foi confirmado (decisão explícita do cliente).
  for (const item of order.order_items) {
    if (item.product_type_snapshot === "fisico" && item.variation_id) {
      const { error } = await supabase.rpc("decrement_variation_stock", {
        variation_id: item.variation_id,
        amount: item.quantity,
      });
      if (error) {
        logger.error("Falha ao decrementar estoque", { orderId, variationId: item.variation_id, error: error.message });
      }
    }
  }

  // Entrega digital pela conta do comprador daquela loja: o e-mail leva
  // para /lojas/<loja>/minha-conta (download conferido lá), sem expor a
  // URL permanente do arquivo. Visitante recebe link de resgate de uso
  // único para vincular o pedido à conta dele nesta loja.
  const digitalItems = order.order_items.filter((i: { product_type_snapshot: string }) => i.product_type_snapshot === "digital");
  const downloadLinks: { name: string; link: string }[] = [];
  let accountMessage = "";
  {
    const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? "";
    const { data: storeRow } = await supabase
      .from("stores")
      .select("slug, name")
      .eq("id", order.store_id)
      .maybeSingle();
    const storePath = storeRow?.slug ? `/lojas/${storeRow.slug}` : "";
    if (origin && storePath) {
      if (!order.profile_id && !order.store_customer_id) {
        const token = await createOrderClaimToken(orderId, order.store_id);
        if (token) {
          accountMessage =
            `Para acompanhar o pedido${digitalItems.length ? ", baixar seu produto digital" : ""} e ver o rastreio, ` +
            `crie ou entre na sua conta nesta loja e vincule o pedido por este link (vale 30 dias, uso único): ` +
            `${origin}${storePath}/minha-conta?resgate=${encodeURIComponent(token)}`;
        }
      } else {
        accountMessage =
          `Acompanhe o pedido${digitalItems.length ? ", baixe seu produto digital" : ""} e veja o rastreio ` +
          `na sua conta nesta loja: ${origin}${storePath}/minha-conta`;
      }
    }
    // Sem link de conta (migration 048 ainda não aplicada ou sem origem
    // configurada), mantém a entrega antiga para não travar o comprador.
    if (!accountMessage) {
      for (const item of digitalItems) {
        const link = await generateDigitalDownloadLink(item.product_id);
        if (link) {
          downloadLinks.push({ name: item.product_name_snapshot, link });
          logger.info("Link de download gerado (entrega legada)", { orderId, productId: item.product_id });
        }
      }
    }
  }

  // E-mail de confirmação (Etapa 4, Seção 5) — falha de e-mail é logada,
  // mas não desfaz a confirmação do pagamento (já processada com sucesso).
  try {
    if (skipEmail || !order.payer_email) throw new SkipEmail();
    await sendTransactionalEmail({
      event: "pagamento_aprovado",
      to: { email: order.payer_email ?? "", name: order.customer_name ?? order.profiles?.full_name ?? "Cliente" },
      data: {
        orderId,
        customerName: order.customer_name ?? order.profiles?.full_name ?? "Cliente",
        extraMessage: [buildExtraMessageByItemTypes(order.order_items, downloadLinks), accountMessage]
          .filter(Boolean)
          .join(" "),
      },
    });
  } catch (error) {
    if (error instanceof SkipEmail) {
      // pedido de balcão ou sem e-mail: nada a enviar
    } else logger.warn("Falha ao enviar e-mail de pagamento aprovado (pedido já processado normalmente)", {
      orderId,
      error: error instanceof Error ? error.message : String(error),
    });
  }

  logger.info("Automações de pagamento aprovado concluídas", { orderId, total: formatCurrency(order.total) });
}

class SkipEmail extends Error {}

function buildExtraMessageByItemTypes(
  items: { product_type_snapshot: string }[],
  downloadLinks: { name: string; link: string }[] = []
): string {
  const hasDigital = items.some((i) => i.product_type_snapshot === "digital");
  const hasPhysical = items.some((i) => i.product_type_snapshot === "fisico");

  const parts: string[] = [];
  if (hasDigital && downloadLinks.length > 0) {
    parts.push(
      "Seu e-book já está liberado para download: " +
        downloadLinks.map((d) => `${d.name}: ${d.link}`).join(" · ") +
        ". Guarde este e-mail — quem tem conta também encontra o arquivo na área de downloads."
    );
  } else if (hasDigital) {
    parts.push("Seu produto digital foi liberado para download.");
  }
  if (hasPhysical) {
    parts.push("Seu produto físico tem frete grátis embutido e prazo de entrega de 4 a 7 semanas; você recebe o rastreio para acompanhar.");
  }
  return parts.join(" ");
}
