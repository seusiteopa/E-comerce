/**
 * Estado real da conexão Mercado Pago de uma loja (Etapa 1 — 23/12/2026).
 *
 * A loja da própria plataforma cobra com a conta principal (token em
 * variável de ambiente) e NÃO tem linha em store_payment_connections —
 * olhar só essa tabela gerava o falso alarme de "não conectado" mesmo com
 * pedidos pagos. As demais lojas cobram com a conta delas (OAuth).
 */
export interface PaymentConnectionInput {
  isPlatformOwned: boolean;
  /** MERCADOPAGO_ACCESS_TOKEN configurado no servidor (conta principal). */
  platformTokenConfigured: boolean;
  /** Status em store_payment_connections, quando existe linha. */
  connectionStatus?: string | null;
  /** A linha de conexão tem token guardado? */
  hasStoredToken?: boolean;
}

export interface PaymentConnectionState {
  connected: boolean;
  source: "conta-principal" | "conta-da-loja" | "nenhuma";
  label: string;
  /** Passo exato para resolver, quando não está conectado. */
  nextStep: string | null;
}

export function paymentConnectionState(input: PaymentConnectionInput): PaymentConnectionState {
  if (input.isPlatformOwned) {
    if (input.platformTokenConfigured) {
      return {
        connected: true,
        source: "conta-principal",
        label: "Conta principal conectada",
        nextStep: null,
      };
    }
    return {
      connected: false,
      source: "nenhuma",
      label: "Conta principal não configurada",
      nextStep:
        "Configure a variável MERCADOPAGO_ACCESS_TOKEN no servidor (Netlify) com o token da conta Mercado Pago principal da Vecorion e faça um novo deploy.",
    };
  }

  if (input.connectionStatus === "conectado" && input.hasStoredToken !== false) {
    return { connected: true, source: "conta-da-loja", label: "Conectado", nextStep: null };
  }

  return {
    connected: false,
    source: "nenhuma",
    label: input.connectionStatus === "expirado" ? "Conexão expirada" : "Não conectado",
    nextStep:
      "Abra Admin → Pagamentos, clique em “Conectar Mercado Pago”, autorize com a conta Mercado Pago da loja e volte para a tela de Pagamentos.",
  };
}
