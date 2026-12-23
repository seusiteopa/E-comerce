import "server-only";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { investimentoDoBriefing, mensalCentsDe, type MensalOpts } from "@/lib/billing/contratacao";

/**
 * Preços configuráveis no painel (Etapa 3): robô e curso. Enquanto o valor
 * estiver vazio na tabela, o serviço mostra "valor a definir" e nada é
 * cobrado — nunca inventar preço. Tolerante à migration 039 pendente.
 */
export type ServicoConfiguravel = "robo" | "curso";

export async function getPrecosConfigurados(): Promise<Record<ServicoConfiguravel, number | null>> {
  const out: Record<ServicoConfiguravel, number | null> = { robo: null, curso: null };
  try {
    const service = createSupabaseServiceClient();
    const { data, error } = await service
      .from("platform_service_prices")
      .select("service_kind, monthly_amount_cents")
      .in("service_kind", ["robo", "curso"]);
    if (error) return out;
    for (const row of data ?? []) {
      if (row.service_kind === "robo" || row.service_kind === "curso") {
        out[row.service_kind as ServicoConfiguravel] =
          row.monthly_amount_cents && row.monthly_amount_cents > 0 ? row.monthly_amount_cents : null;
      }
    }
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
  if (kind === "robo" || kind === "curso") {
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
