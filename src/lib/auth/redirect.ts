/**
 * Destino seguro depois de entrar/criar conta: só caminhos do próprio site.
 * Qualquer coisa externa (//outro-site, https://...) cai no destino padrão.
 */
export function safeInternalPath(value: string | null | undefined, fallback = "/conta"): string {
  if (!value) return fallback;
  const path = value.trim();
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\")) return fallback;
  if (/[\s\\]/.test(path)) return fallback;
  return path;
}

/** Monta o link de login/cadastro levando a página de origem para voltar depois. */
export function authHref(page: "/login" | "/cadastro", returnTo?: string | null): string {
  const safe = returnTo ? safeInternalPath(returnTo, "") : "";
  return safe ? `${page}?redirecionar=${encodeURIComponent(safe)}` : page;
}
