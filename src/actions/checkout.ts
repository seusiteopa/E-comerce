"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireAuthenticatedProfile, UnauthorizedError } from "@/lib/auth";
import { createOrderSchema } from "@/lib/validation/schemas";
import { validateCoupon } from "@/domain/cupom/regras";
import { orderRequiresAddress } from "@/domain/pedido/regras";
import { ActionResult, actionSuccess, actionError } from "@/lib/action-result";
import { logger } from "@/lib/logger";
import { ProductType } from "@/types";
import { ProductRow, ProductVariationRow } from "@/types/database";
import { createCardPayment, createPaymentPreference, createPixPayment, fetchPaymentStatus } from "@/lib/integrations/mercadopago";
import { sendTransactionalEmail } from "@/lib/integrations/email";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { getStoreOpenStatus } from "@/lib/store/hours-data";
import { checkSelection } from "@/lib/produto/opcoes";
import { getCurrentStore, getRequestOrigin } from "@/lib/store/current";
import { getStorePaymentContext, PaymentNotConnectedError, type StorePaymentContext } from "@/lib/integrations/mercadopago/oauth";
import { z } from "zod";
import { registerCheckoutLead, markCheckoutLeadPaid } from "@/lib/checkout/leads";
import { calculateOrderTotal } from "@/lib/checkout/totals";
import { ensureStoreCustomer } from "@/lib/store/customer";


/** Avisa o contato da loja (e-mail cadastrado nas configurações) sobre pagamento que não concluiu. Nunca bloqueia a venda. */
async function notifyStorePaymentFailure(storeId: string, storeName: string, orderId: string, reason: string): Promise<void> {
  try {
    const service = createSupabaseServiceClient();
    const { data: setting } = await service
      .from("site_settings")
      .select("value")
      .eq("store_id", storeId)
      .eq("key", "contact_email")
      .maybeSingle();
    const email = setting?.value?.trim();
    if (!email) return;
    await sendTransactionalEmail({
      event: "falha_pagamento",
      to: { email, name: storeName },
      data: { orderId, storeName, reason },
    });
  } catch {
    logger.warn("Aviso de falha de pagamento não pôde ser enviado", { storeId, orderId });
  }
}

type CreateOrderResult =
  | {
      orderId: string;
      total: number;
      paymentMethod: "pix";
      paymentId: string;
      qrCodeBase64: string;
      qrCode: string;
    }
  | {
      orderId: string;
      total: number;
      paymentMethod: "card";
      paymentId: string;
      status: string;
    }
  | {
      orderId: string;
      total: number;
      paymentMethod: "redirect";
      checkoutUrl: string;
    };

/** Traduz o motivo da recusa do Mercado Pago para algo que a pessoa consiga resolver. */
function cardRejectionMessage(detail: string | null): string {
  switch (detail) {
    case "cc_rejected_insufficient_amount":
      return "Cartão sem saldo ou limite suficiente para este pagamento.";
    case "cc_rejected_bad_filled_card_number":
    case "cc_rejected_bad_filled_date":
    case "cc_rejected_bad_filled_security_code":
    case "cc_rejected_bad_filled_other":
      return "Algum dado do cartão está incorreto. Confira número, validade e código de segurança.";
    case "cc_rejected_call_for_authorize":
      return "O banco pediu autorização para este pagamento. Ligue para o banco ou use outro cartão.";
    case "cc_rejected_card_disabled":
      return "Este cartão está desabilitado. Fale com o banco ou use outro cartão.";
    case "cc_rejected_high_risk":
      return "O pagamento não foi aprovado por segurança. Tente outro cartão ou pague com Pix.";
    case "cc_rejected_duplicated_payment":
      return "Já existe um pagamento igual em análise. Aguarde alguns minutos.";
    default:
      return "Este cartão não aprovou o pagamento. Tente outro cartão ou pague com Pix.";
  }
}

export async function createOrderAction(input: unknown): Promise<ActionResult<CreateOrderResult>> {
  const parsed = createOrderSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("Não foi possível processar seu carrinho. Atualize a página e tente novamente.");
  }

  // Checkout sem login de verdade: quem está logado compra com a conta;
  // visitante compra informando só nome/e-mail (e endereço, se for físico).
  let profile: Awaited<ReturnType<typeof requireAuthenticatedProfile>> | null = null;
  try {
    profile = await requireAuthenticatedProfile();
  } catch (error) {
    if (!(error instanceof UnauthorizedError)) throw error;
    if (!parsed.data.guest) {
      return actionError("Informe seu nome e e-mail para finalizar a compra, ou entre na sua conta.");
    }
  }
  const guest = profile ? null : parsed.data.guest!;
  const customerName = profile?.full_name ?? guest!.name;

  const store = await getCurrentStore();
  const storeId = store.id;

  // Logado comprando nesta loja: pedido nasce ligado ao cadastro de
  // comprador DESTA loja (visitante continua sem conta).
  const storeCustomer = profile
    ? await ensureStoreCustomer({ storeId, profileId: profile.id, fullName: profile.full_name })
    : null;

  // Loja pausada pelo dono da plataforma não aceita pedidos novos.
  if (store.status === "pausada" || store.status === "encerrada") {
    return actionError("Esta loja está temporariamente indisponível.");
  }

  // Fora do horário de funcionamento a loja não finaliza pedido (a navegação continua).
  // A loja da plataforma é online 24h e não tem horário de fechamento.
  const openStatus = store.is_platform_owned ? { open: true, opensAt: null } : await getStoreOpenStatus(storeId);
  if (!openStatus.open) {
    return actionError(
      openStatus.opensAt
        ? `A loja está fechada agora. Abre hoje às ${openStatus.opensAt}.`
        : "A loja está fechada agora. Tente no próximo dia de funcionamento."
    );
  }
  // Cada loja cobra com a PRÓPRIA conta Mercado Pago (OAuth). Sem conexão, não há como cobrar:
  // nunca usar o token de outra conta (o dinheiro cairia no lugar errado).
  let paymentContext: StorePaymentContext;
  try {
    paymentContext = await getStorePaymentContext(store);
  } catch (error) {
    if (error instanceof PaymentNotConnectedError) {
      return actionError("Esta loja ainda não está habilitada para pagamentos online.");
    }
    logger.error("Falha ao preparar pagamento da loja", {
      storeId,
      error: error instanceof Error ? error.message : String(error),
    });
    return actionError("Não foi possível iniciar o pagamento agora. Tente novamente em instantes.");
  }

  const supabase = profile ? await createSupabaseServerClient() : createSupabaseServiceClient();
  const payerEmail = profile ? (await (await createSupabaseServerClient()).auth.getUser()).data.user?.email ?? "" : guest!.email;

  const productIds = parsed.data.items.map((i) => i.productId);
  const { data: products, error: productsError } = await supabase
    .from("products")
    .select("*")
    .in("id", productIds)
    .eq("store_id", storeId)
    .eq("status", "ativo");

  if (productsError || !products || products.length !== productIds.length) {
    return actionError("Um ou mais itens do seu carrinho não estão mais disponíveis.");
  }

  const variationIds = parsed.data.items.map((i) => i.variationId).filter(Boolean) as string[];
  const physicalProductIds = (products as ProductRow[]).filter((p) => p.type === "fisico").map((p) => p.id);
  const { data: variations } = physicalProductIds.length
    ? await supabase.from("product_variations").select("*").in("product_id", physicalProductIds)
    : { data: [] as ProductVariationRow[] };
  void variationIds;

  const orderItemsToInsert: {
    product_id: string;
    variation_id: string | null;
    product_name_snapshot: string;
    product_type_snapshot: ProductType;
    unit_price_snapshot: number;
    quantity: number;
  }[] = [];

  let subtotal = 0;
  const itemTypes: ProductType[] = [];

  for (const item of parsed.data.items) {
    const product = (products as ProductRow[]).find((p) => p.id === item.productId);
    if (!product) return actionError("Produto não encontrado.");

    // Opções escolhidas: confere grupos, limites e soma o valor extra no servidor (nunca confia no carrinho).
    let optionExtra = 0;
    let optionLabels: string[] = [];
    if (item.optionIds && item.optionIds.length > 0) {
      const { data: groupRows } = await supabase
        .from("product_option_groups")
        .select("id, name, required, min_choices, max_choices")
        .eq("product_id", product.id)
        .order("position");
      const { data: optionRows } = await supabase
        .from("product_options")
        .select("id, group_id, name, extra_price")
        .eq("product_id", product.id);
      const selectable = (groupRows ?? []).map((g) => ({
        id: g.id,
        name: g.name,
        required: g.required,
        min_choices: g.min_choices,
        max_choices: g.max_choices,
        options: (optionRows ?? [])
          .filter((o) => o.group_id === g.id)
          .map((o) => ({ id: o.id, name: o.name, extra_price: Number(o.extra_price) })),
      }));
      const check = checkSelection(selectable, item.optionIds);
      if ("error" in check) return actionError(`${product.name}: ${check.error}`);
      optionExtra = check.extra;
      optionLabels = check.labels;
    } else {
      // Grupos obrigatórios também valem sem escolha enviada.
      const { data: required } = await supabase
        .from("product_option_groups")
        .select("name, required, min_choices")
        .eq("product_id", product.id)
        .eq("required", true);
      if ((required ?? []).length > 0) return actionError(`${product.name}: escolha as opções obrigatórias antes de comprar.`);
    }

    itemTypes.push(product.type);

    const unitPrice = Number(product.promo_price ?? product.price);

    let resolvedVariationId = item.variationId ?? null;
    if (product.type === "fisico") {
      const productVariations = (variations as ProductVariationRow[]).filter((v) => v.product_id === product.id);
      const variation =
        productVariations.find((v) => v.id === item.variationId) ??
        (productVariations.length === 1 ? productVariations[0] : undefined);
      if (!variation) {
        return actionError(`Selecione uma variação válida para "${product.name}".`);
      }
      resolvedVariationId = variation.id;
      if (variation.stock < item.quantity) {
        return actionError(`Estoque insuficiente para "${product.name}" (disponível: ${variation.stock}).`);
      }
    }

    const linePrice = unitPrice + optionExtra;
    orderItemsToInsert.push({
      product_id: product.id,
      variation_id: resolvedVariationId,
      product_name_snapshot: optionLabels.length > 0 ? `${product.name} (${optionLabels.join(", ")})` : product.name,
      product_type_snapshot: product.type,
      unit_price_snapshot: linePrice,
      quantity: item.quantity,
    });

    subtotal += linePrice * item.quantity;
  }

  const needsAddress = orderRequiresAddress(itemTypes);
  if (needsAddress && !parsed.data.addressId && !parsed.data.guestAddress) {
    return actionError("Informe um endereço de entrega para os itens físicos do seu carrinho.");
  }
  // Frete grátis embutido: todos os físicos do carrinho já incluem o frete
  // no preço (eletrônicos internacionais) — nada de calcular Correios.
  const physicalProducts = (products as ProductRow[]).filter((p) => p.type === "fisico");
  const allPhysicalFreeShipping =
    physicalProducts.length > 0 &&
    physicalProducts.every((p) => p.free_shipping === true || (p.free_shipping === undefined && p.category_slug === "eletronicos"));

  let discount = 0;
  if (parsed.data.couponCode) {
    const { data: coupon } = await supabase
      .from("coupons")
      .select("*")
      .eq("store_id", storeId)
      .eq("code", parsed.data.couponCode.toUpperCase())
      .maybeSingle();

    if (!coupon) {
      return actionError("Cupom inválido.");
    }

    const usageQuery = supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("store_id", storeId)
      .eq("coupon_code", coupon.code);
    const { count: previousUsage } = profile
      ? await usageQuery.eq("profile_id", profile.id)
      : await usageQuery.eq("payer_email", payerEmail);

    const validation = validateCoupon({
      coupon,
      now: new Date(),
      cartSubtotal: subtotal,
      customerPreviousUsageCount: previousUsage ?? 0,
    });

    if (!validation.valid) {
      return actionError(validation.reason ?? "Cupom inválido para este carrinho.");
    }

    discount = validation.discountAmount ?? 0;
  }

  // Endereço de entrega: snapshot no pedido (vale para visitante e logado).
  let shippingAddress: Record<string, string | null> | null = null;
  let destinationZipCode: string | null = null;
  if (needsAddress && parsed.data.guestAddress) {
    const a = parsed.data.guestAddress;
    shippingAddress = {
      zip_code: a.zipCode, street: a.street, number: a.number, complement: a.complement ?? null,
      neighborhood: a.neighborhood, city: a.city, state: a.state,
    };
    destinationZipCode = a.zipCode;
  } else if (needsAddress && parsed.data.addressId && profile) {
    const { data: address } = await supabase
      .from("addresses")
      .select("zip_code, street, number, complement, neighborhood, city, state, store_customer_id")
      .eq("id", parsed.data.addressId)
      .eq("profile_id", profile.id)
      .single();
    // Endereço salvo em outra loja não é usado aqui.
    if (address?.store_customer_id && storeCustomer && address.store_customer_id !== storeCustomer.id) {
      return actionError("Endereço não encontrado para o seu usuário nesta loja.");
    }
    if (!address) {
      return actionError("Endereço não encontrado para o seu usuário.");
    }
    const { store_customer_id: _addrCustomer, ...addressSnapshot } = address;
    void _addrCustomer;
    shippingAddress = addressSnapshot;
    destinationZipCode = address.zip_code;
  }

  let shipping = 0;
  if (needsAddress && !allPhysicalFreeShipping) {
    if (!destinationZipCode) {
      return actionError("Informe um endereço de entrega para os itens físicos do seu carrinho.");
    }
    try {
      const { calculateShipping } = await import("@/lib/integrations/correios");
      const totalWeightGrams = orderItemsToInsert.reduce((sum, item) => sum + 500 * item.quantity, 0);
      const options = await calculateShipping({
        destinationZipCode,
        totalWeightGrams,
        dimensions: { widthCm: 20, heightCm: 10, lengthCm: 30 },
      });
      const chosen = options.find((o) => o.method === parsed.data.shippingMethod) ?? options[0];
      shipping = chosen.price;
    } catch (error) {
      logger.error("Falha ao calcular frete durante criação do pedido", {
        userId: profile?.id ?? "visitante",
        error: error instanceof Error ? error.message : String(error),
      });
      return actionError("Não foi possível confirmar o valor do frete agora. Tente novamente.");
    }
  }

  const total = calculateOrderTotal({ subtotal, shipping, discount });

  const orderInsert = {
    store_id: storeId,
    profile_id: profile?.id ?? null,
    store_customer_id: storeCustomer?.id ?? null,
    address_id: profile ? parsed.data.addressId ?? null : null,
    subtotal,
    shipping,
    discount,
    total,
    coupon_code: parsed.data.couponCode?.toUpperCase() ?? null,
    payer_email: payerEmail,
    customer_name: customerName,
    status: "aguardando_pagamento",
  };
  // shipping_address/guest_phone são da migration 037. Se ela ainda não foi
  // aplicada, só repete sem os campos novos quando o endereço não se perde
  // (digital ou logado com address_id); visitante com físico precisa deles.
  let { data: order, error: orderError } = await supabase
    .from("orders")
    .insert({ ...orderInsert, shipping_address: shippingAddress, guest_phone: guest?.phone ?? null })
    .select()
    .single();
  if (orderError && !(guest && needsAddress)) {
    logger.warn("Pedido sem campos das migrations 037/048 (aplicar supabase/migrations)", { error: orderError.message });
    const { store_customer_id: _omit, ...legacyInsert } = orderInsert;
    void _omit;
    ({ data: order, error: orderError } = await supabase.from("orders").insert(legacyInsert).select().single());
  }

  if (orderError || !order) {
    logger.error("Erro ao criar pedido", { userId: profile?.id ?? "visitante", error: orderError?.message });
    return actionError("Não foi possível criar seu pedido agora. Tente novamente.");
  }

  const serviceClient = createSupabaseServiceClient();

  const { error: itemsError } = await serviceClient
    .from("order_items")
    .insert(orderItemsToInsert.map((item) => ({ ...item, order_id: order.id })));

  if (itemsError) {
    logger.error("Erro ao criar itens do pedido", { orderId: order.id, error: itemsError.message });
    return actionError("Não foi possível registrar os itens do seu pedido.");
  }

  const { error: paymentError } = await serviceClient.from("payments").insert({
    store_id: storeId,
    order_id: order.id,
    amount: total,
    status: "pendente",
  });

  if (paymentError) {
    logger.error("Erro ao criar registro de pagamento", { orderId: order.id, error: paymentError.message });
  }

  const description = `Pedido ${order.id} — ${store.name}`;

  let result: CreateOrderResult;
  try {
    if (parsed.data.paymentMethod === "pix") {
      const pix = await createPixPayment({
        orderId: order.id,
        totalAmount: total,
        description,
        payerEmail,
        payerDocument: parsed.data.payerDocument,
        accessToken: paymentContext.accessToken,
        applicationFee: paymentContext.feeFor(total),
        storeId,
      });
      result = {
        orderId: order.id,
        total,
        paymentMethod: "pix",
        paymentId: pix.paymentId,
        qrCodeBase64: pix.qrCodeBase64,
        qrCode: pix.qrCode,
      };
    } else if (parsed.data.paymentMethod === "cartao") {
      if (!parsed.data.cardToken || !parsed.data.cardPaymentMethodId) {
        return actionError("Confira os dados do cartão e tente novamente.");
      }
      const card = await createCardPayment({
        orderId: order.id,
        totalAmount: total,
        description,
        payerEmail,
        payerDocument: parsed.data.payerDocument,
        cardToken: parsed.data.cardToken,
        paymentMethodId: parsed.data.cardPaymentMethodId,
        accessToken: paymentContext.accessToken,
        applicationFee: paymentContext.feeFor(total),
        storeId,
      });
      if (card.status === "rejected") {
        logger.warn("Cartão recusado pelo Mercado Pago", { orderId: order.id, statusDetail: card.statusDetail, integration: "mercadopago" });
        await notifyStorePaymentFailure(store.id, store.name, order.id, cardRejectionMessage(card.statusDetail));
        return actionError(cardRejectionMessage(card.statusDetail));
      }
      result = { orderId: order.id, total, paymentMethod: "card", paymentId: card.paymentId, status: card.status };
    } else {
      const preference = await createPaymentPreference({
        orderId: order.id,
        totalAmount: total,
        description,
        payerEmail,
        payerDocument: parsed.data.payerDocument,
        accessToken: paymentContext.accessToken,
        applicationFee: paymentContext.feeFor(total),
        storeId,
        storeOrigin: await getRequestOrigin(),
      });
      result = { orderId: order.id, total, paymentMethod: "redirect", checkoutUrl: preference.checkoutUrl };
    }
  } catch (error) {
    logger.error("Pedido criado mas falhou ao iniciar pagamento", {
      orderId: order.id,
      error: error instanceof Error ? error.message : String(error),
    });
    await notifyStorePaymentFailure(store.id, store.name, order.id, "não foi possível iniciar o pagamento");
    return actionError("Seu pedido foi registrado, mas não foi possível iniciar o pagamento. Tente novamente.");
  }

  try {
    await sendTransactionalEmail({
      event: "pedido_criado",
      to: { email: payerEmail, name: customerName },
      data: { orderId: order.id, customerName, total: `R$ ${total.toFixed(2)}` },
    });
  } catch {
    logger.warn("E-mail de pedido criado não pôde ser enviado", { orderId: order.id });
  }

  // Pedido criado: quem concluiu o checkout não recebe o lembrete de carrinho.
  try {
    if (payerEmail) await markCheckoutLeadPaid({ storeId: store.id, email: payerEmail });
  } catch {
    // não interrompe a venda
  }
  logger.info("Pedido criado", { orderId: order.id, userId: profile?.id ?? "visitante", paymentMethod: parsed.data.paymentMethod });

  return actionSuccess(result);
}

export async function getPixPaymentStatusAction(
  paymentId: string
): Promise<ActionResult<{ status: string }>> {
  try {
    const store = await getCurrentStore();
    const paymentContext = await getStorePaymentContext(store);
    const result = await fetchPaymentStatus(paymentId, paymentContext.accessToken);
    return actionSuccess({ status: result.status });
  } catch (error) {
    logger.error("Erro ao consultar status do pagamento Pix", {
      paymentId,
      error: error instanceof Error ? error.message : String(error),
    });
    return actionError("Não foi possível verificar o status do pagamento agora.");
  }
}

const leadCartSchema = z.object({
  email: z.string().trim().email().optional(),
  items: z
    .array(z.object({ name: z.string().max(200), quantity: z.number().int().min(1).max(999), unitPrice: z.number().min(0) }))
    .max(50),
});

/** Registra o carrinho de quem chegou ao pagamento, para o lembrete de 1 hora se não concluir. */
export async function registerCheckoutLeadAction(input: unknown): Promise<ActionResult> {
  const parsed = leadCartSchema.safeParse(input);
  if (!parsed.success) return actionSuccess(undefined);
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const email = user?.email ?? parsed.data.email;
  if (!email) return actionSuccess(undefined);
  const store = await getCurrentStore();
  await registerCheckoutLead({ storeId: store.id, email, cart: parsed.data.items });
  return actionSuccess(undefined);
}
