/**
 * Regra de liberação do painel de uma loja de cliente. Lojas da plataforma não passam por aqui.
 *
 * A autorização da mensalidade por cartão deixou de existir: as cobranças agora são enviadas pelo dono da
 * plataforma, por Pix. Por isso "pendente" e "sem assinatura" liberam o painel; quem trava a loja é a cobrança
 * vencida (ver isBlockedByOverdue) ou uma decisão do dono (pausada, cancelada ou inadimplente).
 */
export const BLOCKED_SUBSCRIPTION_STATUSES = ["inadimplente", "pausada", "cancelada"] as const;

export function isStoreAuthorized(billing: { subscription_status?: string | null; painel_liberado?: boolean | null } | null): boolean {
  if (!billing) return false;
  if (billing.painel_liberado) return true;
  const status = billing.subscription_status;
  if (!status) return false;
  return !(BLOCKED_SUBSCRIPTION_STATUSES as readonly string[]).includes(status);
}
