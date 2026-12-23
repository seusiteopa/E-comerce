import "server-only";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { logger } from "@/lib/logger";
import { limparTextoEvento, type PlatformEvent } from "@/lib/analytics/eventos";

/**
 * Registra um evento da plataforma (funil/aba de dados). Tolerante à
 * migration 040 pendente e a qualquer falha: analytics nunca quebra o
 * fluxo principal (cadastro, briefing, compra...).
 */
export async function recordPlatformEvent(input: {
  event: PlatformEvent;
  userId?: string | null;
  storeId?: string | null;
  projectId?: string | null;
  sessionId?: string | null;
  path?: string | null;
  referrer?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  metadata?: Record<string, string | number | boolean | null>;
}): Promise<void> {
  try {
    const service = createSupabaseServiceClient();
    const { error } = await service.from("platform_events").insert({
      event_name: input.event,
      user_id: input.userId ?? null,
      store_id: input.storeId ?? null,
      project_id: input.projectId ?? null,
      session_id: limparTextoEvento(input.sessionId, 80),
      path: limparTextoEvento(input.path, 300),
      referrer: limparTextoEvento(input.referrer, 300),
      utm_source: limparTextoEvento(input.utmSource, 80),
      utm_medium: limparTextoEvento(input.utmMedium, 80),
      utm_campaign: limparTextoEvento(input.utmCampaign, 80),
      metadata: input.metadata ?? {},
    });
    if (error) logger.warn("Evento da plataforma não registrado (migration 040 pendente?)", { event: input.event, error: error.message });
  } catch (error) {
    logger.warn("Evento da plataforma não registrado", { event: input.event, error: error instanceof Error ? error.message : String(error) });
  }
}

/** Data ISO de N dias atrás (janela das abas de dados). */
export function diasAtrasIso(dias: number): string {
  return new Date(Date.now() - dias * 86_400_000).toISOString();
}
