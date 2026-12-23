/**
 * Eventos da plataforma e funil (Etapa 4 — 23/12/2026), regras puras:
 * visita → cadastro → login → briefing → criação → compra/assinatura,
 * incluindo quem não compra. Sem credencial do GA4, a aba de dados
 * mostra estes eventos próprios e o estado "aguardando configuração"
 * do GA4 — nunca número inventado.
 */

export const PLATFORM_EVENTS = [
  "visita", "clique", "cadastro", "login", "briefing", "criacao", "compra", "assinatura",
] as const;
export type PlatformEvent = (typeof PLATFORM_EVENTS)[number];

export const EVENTO_LABEL: Record<string, string> = {
  visita: "Visitas",
  clique: "Cliques",
  cadastro: "Cadastros",
  login: "Logins",
  briefing: "Briefings enviados",
  criacao: "Criações (loja/site/serviço)",
  compra: "Compras",
  assinatura: "Assinaturas pagas",
};

/** Etapas do funil completo, na ordem. */
export const FUNIL: PlatformEvent[] = [
  "visita", "cadastro", "login", "briefing", "criacao", "compra", "assinatura",
];

export function isPlatformEvent(value: string): value is PlatformEvent {
  return (PLATFORM_EVENTS as readonly string[]).includes(value);
}

export interface FunilEtapa {
  event: PlatformEvent;
  label: string;
  total: number;
  /** % em relação à etapa anterior (null na primeira ou sem base). */
  conversaoAnterior: number | null;
  /** % em relação às visitas (null sem visitas). */
  conversaoVisitas: number | null;
}

export function montarFunil(counts: Partial<Record<string, number>>): FunilEtapa[] {
  const visitas = counts.visita ?? 0;
  return FUNIL.map((event, i) => {
    const total = counts[event] ?? 0;
    const anterior = i === 0 ? null : counts[FUNIL[i - 1]] ?? 0;
    return {
      event,
      label: EVENTO_LABEL[event],
      total,
      conversaoAnterior: anterior && anterior > 0 ? Math.round((total / anterior) * 1000) / 10 : null,
      conversaoVisitas: visitas > 0 ? Math.round((total / visitas) * 1000) / 10 : null,
    };
  });
}

/** Origem legível do referrer (domínio) ou "Direto / sem origem". */
export function origemDoReferrer(referrer: string | null | undefined): string {
  if (!referrer) return "Direto / sem origem";
  try {
    return new URL(referrer).hostname.replace(/^www\./, "");
  } catch {
    return "Direto / sem origem";
  }
}

/** Limpa texto vindo do navegador antes de gravar (tamanho e caracteres). */
export function limparTextoEvento(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const clean = value.trim().slice(0, max);
  return clean || null;
}

/** ID de medição GA4 válido (G-XXXX) e ID de propriedade só dígitos. */
export function ga4MeasurementValido(value: string | null | undefined): boolean {
  return Boolean(value && /^G-[A-Z0-9]{4,20}$/i.test(value.trim()));
}
export function ga4PropertyValido(value: string | null | undefined): boolean {
  return Boolean(value && /^\d{5,20}$/.test(value.trim()));
}
