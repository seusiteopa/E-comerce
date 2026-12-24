import "server-only";
import { logger } from "@/lib/logger";

/**
 * Módulo de fronteira com o Brevo (Etapa 4/7 — provedor confirmado).
 * Usa a API HTTP transacional do Brevo diretamente (sem SDK adicional,
 * para manter a dependência mínima) — POST https://api.brevo.com/v3/smtp/email.
 */

const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";
const SENDER = { name: "Vecorion", email: "loja@vecorion.com.br" }; // TODO: confirmar e-mail remetente verificado no Brevo

export type TransactionalEmailEvent =
  | "cupom_fidelidade"
  | "recuperar_carrinho"
  | "lembrete_mensalidade"
  | "falha_pagamento"
  | "pedido_criado"
  | "pagamento_aprovado"
  | "pedido_enviado"
  | "orcamento_recebido"
  | "mensalidade_atrasada"
  | "mensalidade_confirmada"
  | "cobranca_assinatura"
  | "convite_cliente"
  | "resgate_pedido";

export interface SendTransactionalEmailInput {
  event: TransactionalEmailEvent;
  to: { email: string; name: string };
  data: Record<string, string | number>;
}

const subjectByEvent: Record<TransactionalEmailEvent, string> = {
  cupom_fidelidade: "Você ganhou um cupom de desconto",
  recuperar_carrinho: "Você deixou itens no carrinho",
  lembrete_mensalidade: "Sua mensalidade Vecorion vence em breve",
  falha_pagamento: "Pagamento não concluído em um pedido — Vecorion",
  pedido_criado: "Recebemos seu pedido — Vecorion",
  pagamento_aprovado: "Pagamento confirmado — Vecorion",
  pedido_enviado: "Seu pedido foi enviado — Vecorion",
  orcamento_recebido: "Recebemos sua solicitação de orçamento — Vecorion",
  mensalidade_atrasada: "Não conseguimos cobrar a mensalidade da sua loja — Vecorion",
  mensalidade_confirmada: "Mensalidade da sua loja confirmada — Vecorion",
  cobranca_assinatura: "Sua assinatura Vecorion",
  convite_cliente: "Seu acesso à Vecorion está pronto — crie sua senha",
  resgate_pedido: "Vincule seu pedido à sua conta da loja",
};

/**
 * Escapa caracteres HTML especiais antes de interpolar qualquer dado
 * fornecido por usuário (nome de cliente, nome de serviço etc.) no corpo
 * do e-mail. Sem isso, alguém poderia cadastrar um nome contendo HTML/JS
 * e injetar conteúdo arbitrário no e-mail enviado via Brevo — encontrado
 * e corrigido durante a QA da Etapa 11.
 */
function escapeHtml(value: string | number): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * Monta o corpo HTML do e-mail a partir do evento. Nesta etapa, o corpo é
 * gerado de forma simples e direta em código — se o volume de e-mails
 * justificar no futuro, isso pode migrar para templates gerenciados
 * diretamente no painel do Brevo (por ID de template), sem mudar a
 * assinatura desta função.
 */
function buildEmailHtml(event: TransactionalEmailEvent, data: Record<string, string | number>): string {
  const safe = Object.fromEntries(Object.entries(data).map(([key, value]) => [key, escapeHtml(value)]));

  switch (event) {
    case "cupom_fidelidade":
      return `<p>Olá!</p><p>Obrigado por comprar na ${safe.storeName} de novo. Você ganhou ${safe.discount}% de desconto na próxima compra.</p><p>Seu cupom: <strong>${safe.code}</strong>, válido até ${safe.validUntil}, para uso único.</p>`;
    case "recuperar_carrinho":
      return `<p>Olá!</p><p>Você deixou uma compra pendente na ${safe.storeName}: ${safe.items} (total R$ ${safe.total}).</p><p><a href="${safe.link}">Voltar e finalizar a compra</a></p>`;
    case "lembrete_mensalidade":
      return `<p>Olá!</p><p>Sua mensalidade de R$ ${safe.amount} vence em ${safe.dueDate}.</p><p>Para manter sua loja ativa, pague pelo painel, na tela de Pagamentos e plano. Você tem até 3 dias depois do vencimento.</p>`;
    case "falha_pagamento":
      return `<p>Olá!</p><p>Um pagamento do pedido <strong>#${safe.orderId}</strong> da loja <strong>${safe.storeName}</strong> não foi concluído. Motivo: ${safe.reason}.</p><p>Se o cliente precisar de ajuda, peça para ele tentar outra forma de pagamento.</p>`;
    case "pedido_criado":
      return `<p>Olá, ${safe.customerName}!</p><p>Recebemos seu pedido <strong>#${safe.orderId}</strong>, no valor de ${safe.total}. Assim que o pagamento for confirmado, você recebe um novo aviso por aqui.</p>`;
    case "pagamento_aprovado":
      return `<p>Olá, ${safe.customerName}!</p><p>Seu pagamento do pedido <strong>#${safe.orderId}</strong> foi aprovado. ${safe.extraMessage ?? ""}</p>`;
    case "pedido_enviado":
      return `<p>Olá, ${safe.customerName}!</p><p>Seu pedido <strong>#${safe.orderId}</strong> foi enviado. ${safe.trackingInfo ?? ""}</p>`;
    case "orcamento_recebido":
      return `<p>Olá, ${safe.customerName}!</p><p>Recebemos sua solicitação de orçamento para <strong>${safe.serviceName}</strong>. Nossa equipe entrará em contato em breve.</p>`;
    case "mensalidade_atrasada":
      return `<p>Olá!</p><p>Não conseguimos cobrar a mensalidade da loja <strong>${safe.storeName}</strong> no meio de pagamento autorizado. Sua loja continua funcionando normalmente, mas pedimos que verifique o cartão ou a conta autorizada no Mercado Pago para regularizar.</p>`;
    case "mensalidade_confirmada":
      return `<p>Olá!</p><p>A mensalidade da loja <strong>${safe.storeName}</strong> foi cobrada com sucesso. Obrigado por usar a Vecorion.</p>`;
    case "convite_cliente":
      return `<p>Olá, ${safe.customerName}!</p><p>A Vecorion preparou seu acesso ao sistema, com seu site/loja já cadastrado. Toque no link para criar a sua própria senha e entrar:</p><p><a href="${safe.link}">Criar minha senha e entrar</a></p><p>O link vale por ${safe.validadeDias} dias. Ninguém da Vecorion sabe a sua senha.</p>`;
    case "resgate_pedido":
      return `<p>Olá!</p><p>Você comprou na <strong>${safe.storeName}</strong> (pedido <strong>#${safe.orderId}</strong>). Para acompanhar o pedido, baixar produtos digitais e ver o rastreio na sua conta desta loja, toque no link:</p><p><a href="${safe.link}">Vincular meu pedido</a></p><p>O link vale por 30 dias e só pode ser usado uma vez. Se você não fez essa compra, ignore este e-mail.</p>`;
    case "cobranca_assinatura":
      // Texto da régua de cobrança, configurado pelo dono no painel (já escapado acima).
      return `<p>${String(safe.body ?? "").replace(/\n/g, "<br />")}</p>`;
  }
}

export async function sendTransactionalEmail(input: SendTransactionalEmailInput): Promise<void> {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) {
    logger.error("BREVO_API_KEY não configurado — e-mail não enviado.", { integration: "brevo", event: input.event });
    throw new Error("Serviço de e-mail não configurado.");
  }

  const response = await fetch(BREVO_API_URL, {
    method: "POST",
    headers: {
      "api-key": apiKey,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      sender: SENDER,
      to: [input.to],
      // Régua de cobrança: assunto configurado no painel vem em data.subject.
      subject:
        input.event === "cobranca_assinatura" && typeof input.data.subject === "string" && input.data.subject.trim()
          ? input.data.subject.trim().slice(0, 160)
          : subjectByEvent[input.event],
      htmlContent: buildEmailHtml(input.event, input.data),
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => "");
    logger.error("Falha ao enviar e-mail transacional", {
      integration: "brevo",
      event: input.event,
      status: response.status,
      // Nunca logar o corpo completo (pode conter dado pessoal) — só o
      // suficiente para diagnosticar o tipo de erro retornado pelo Brevo.
      errorSnippet: errorBody.slice(0, 200),
    });
    // Falha de e-mail não deve derrubar o fluxo principal (pagamento já foi
    // processado) — o chamador decide se trata como crítico ou apenas loga.
    throw new Error("Não foi possível enviar o e-mail de notificação.");
  }

  logger.info("E-mail transacional enviado", { integration: "brevo", event: input.event });
}
