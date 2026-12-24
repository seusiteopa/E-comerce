/**
 * Regras puras da separação comprador × sistema (24/12/2026).
 *
 * Comprar numa loja cria só o cadastro de comprador daquela loja
 * (store_customers). O sistema Vecorion (/conta) é outro caso: só entra
 * quem tem papel de sistema de verdade ou acesso explícito concedido
 * quando a pessoa decide criar loja/site/serviço.
 */

export interface SystemAccessEvidence {
  /** profiles.platform_access — concedido no cadastro do sistema ou ao entrar no fluxo de criar loja/serviço. */
  platformAccess: boolean;
  isPlatformAdmin: boolean;
  isStoreMember: boolean;
  hasServiceBrief: boolean;
  hasSubscription: boolean;
  isAgencyOwner: boolean;
  isAgencyClient: boolean;
}

export function hasSystemAccess(evidence: SystemAccessEvidence): boolean {
  return (
    evidence.platformAccess ||
    evidence.isPlatformAdmin ||
    evidence.isStoreMember ||
    evidence.hasServiceBrief ||
    evidence.hasSubscription ||
    evidence.isAgencyOwner ||
    evidence.isAgencyClient
  );
}

export interface BuyerStoreRef {
  slug: string;
  name: string;
}

/**
 * Para onde vai quem é só comprador e tenta abrir /conta do sistema:
 * a conta da loja onde ele é cliente (se for uma só) ou a lista das
 * lojas dele. Nunca o painel do sistema.
 */
export function buyerRedirectPath(stores: BuyerStoreRef[]): string {
  if (stores.length === 1) return `/lojas/${stores[0].slug}/minha-conta`;
  return "/minhas-lojas";
}

export interface OrderOwnership {
  store_id: string;
  profile_id: string | null;
  store_customer_id: string | null;
  status: string;
}

export interface StoreCustomerRef {
  id: string;
  store_id: string;
  profile_id: string;
}

/**
 * O pedido pertence a este comprador NESTA loja? Pedido de outra loja
 * nunca pertence, mesmo sendo da mesma pessoa. O vínculo legado por
 * profile_id só vale enquanto o pedido não tem store_customer_id.
 */
export function orderBelongsToStoreCustomer(
  order: OrderOwnership,
  customer: StoreCustomerRef
): boolean {
  if (order.store_id !== customer.store_id) return false;
  if (order.store_customer_id) return order.store_customer_id === customer.id;
  return order.profile_id !== null && order.profile_id === customer.profile_id;
}

const PAID_STATUSES = ["pago", "em_separacao", "enviado", "entregue"];

/** Download digital só de pedido pago (ou já em entrega) daquela loja, daquele comprador. */
export function canDownloadFromOrder(
  order: OrderOwnership,
  customer: StoreCustomerRef
): boolean {
  return PAID_STATUSES.includes(order.status) && orderBelongsToStoreCustomer(order, customer);
}

/** Resgate de pedido de visitante: só pedido sem dono, da mesma loja, com token válido. */
export function canClaimGuestOrder(
  order: { store_id: string; profile_id: string | null; store_customer_id: string | null },
  customer: StoreCustomerRef,
  token: { expiresAt: Date; usedAt: Date | null },
  now: Date
): boolean {
  if (order.store_id !== customer.store_id) return false;
  if (order.profile_id !== null || order.store_customer_id !== null) return false;
  if (token.usedAt !== null) return false;
  return token.expiresAt.getTime() > now.getTime();
}
