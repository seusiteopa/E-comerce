import "server-only";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { investimentoDoBriefing, mensalCentsDe, type MensalOpts } from "@/lib/billing/contratacao";

/**
 * Preços configuráveis no painel: robô e curso (Etapa 3) e aplicativo
 * (Etapa 5, mensal por loja/site + taxa única opcional da Play Store).
 * Enquanto o valor estiver vazio na tabela, o serviço mostra "valor a
 * definir" e nada é cobrado — nunca inventar preço. Tolerante às
 * migrations 039/041 pendentes.
 */
export type ServicoConfiguravel = "robo" | "curso" | "app" | "restaurante";

export async function getPrecosConfigurados(): Promise<Record<ServicoConfiguravel, number | null>> {
  const out: Record<ServicoConfiguravel, number | null> = { robo: null, curso: null, app: null, restaurante: null };
  try {
    const service = createSupabaseServiceClient();
    const { data, error } = await service
      .from("platform_service_prices")
      .select("service_kind, monthly_amount_cents")
      .in("service_kind", ["robo", "curso", "app", "restaurante"]);
    if (error) return out;
    for (const row of data ?? []) {
      if (row.service_kind === "robo" || row.service_kind === "curso" || row.service_kind === "app" || row.service_kind === "restaurante") {
        out[row.service_kind as ServicoConfiguravel] =
          row.monthly_amount_cents && row.monthly_amount_cents > 0 ? row.monthly_amount_cents : null;
      }
    }
  } catch {
    return out;
  }
  return out;
}

/**
 * Preços do aplicativo (Etapa 5): mensalidade por loja/site e taxa única
 * opcional de publicação na Play Store. Vazio = "valor a definir".
 */
export async function getPrecosApp(): Promise<{ mensalCents: number | null; playStoreTaxaCents: number | null }> {
  const out = { mensalCents: null as number | null, playStoreTaxaCents: null as number | null };
  try {
    const service = createSupabaseServiceClient();
    const { data, error } = await service
      .from("platform_service_prices")
      .select("monthly_amount_cents, one_time_amount_cents")
      .eq("service_kind", "app")
      .maybeSingle();
    if (error || !data) {
      // Migration 041 pendente (sem a taxa única): lê só a mensalidade.
      const fallback = await service
        .from("platform_service_prices")
        .select("monthly_amount_cents")
        .eq("service_kind", "app")
        .maybeSingle();
      const mensal = fallback.data?.monthly_amount_cents;
      out.mensalCents = mensal && mensal > 0 ? mensal : null;
      return out;
    }
    out.mensalCents = data.monthly_amount_cents && data.monthly_amount_cents > 0 ? data.monthly_amount_cents : null;
    out.playStoreTaxaCents =
      data.one_time_amount_cents && data.one_time_amount_cents > 0 ? data.one_time_amount_cents : null;
  } catch {
    return out;
  }
  return out;
}

/** Investimento mensal do briefing atual de um projeto de gestão de anúncios. */
export async function investimentoDoProjeto(projectId: string): Promise<number | null> {
  const service = createSupabaseServiceClient();
  const { data: project } = await service
    .from("service_projects")
    .select("current_version")
    .eq("id", projectId)
    .maybeSingle();
  if (!project) return null;
  const { data: version } = await service
    .from("briefing_versions")
    .select("data")
    .eq("project_id", projectId)
    .eq("version", project.current_version)
    .maybeSingle();
  return investimentoDoBriefing((version?.data ?? null) as Record<string, unknown> | null);
}

/**
 * Opções para resolver o mensal de um projeto: investimento do briefing
 * (gestão) e preço configurado (robô/curso). `briefingData` evita reler o
 * banco quando o briefing acabou de ser enviado.
 */
export async function mensalOptsDoProjeto(
  kind: string,
  projectId: string,
  briefingData?: Record<string, unknown> | null
): Promise<MensalOpts> {
  if (kind === "gestao-anuncios") {
    const investimentoCents = briefingData
      ? investimentoDoBriefing(briefingData)
      : await investimentoDoProjeto(projectId);
    return { investimentoCents };
  }
  if (kind === "robo" || kind === "curso" || kind === "app") {
    const precos = await getPrecosConfigurados();
    return { configuradoCents: precos[kind] };
  }
  return {};
}

/** Mensal resolvido de um projeto (null = nada a cobrar ainda). */
export async function mensalDoProjeto(
  kind: string,
  projectId: string,
  briefingData?: Record<string, unknown> | null
): Promise<number | null> {
  return mensalCentsDe(kind, await mensalOptsDoProjeto(kind, projectId, briefingData));
}
