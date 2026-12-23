import type { Metadata } from "next";
import Container from "@/components/ui/Container";
import { requirePlatformPage } from "@/lib/platform";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { EVENTO_LABEL, montarFunil, origemDoReferrer } from "@/lib/analytics/eventos";
import { ga4CredencialConfigurada, ga4Resumo } from "@/lib/analytics/ga4";
import { diasAtrasIso } from "@/lib/analytics/record";
import Ga4ConfigForm from "@/components/plataforma/Ga4ConfigForm";

export const metadata: Metadata = { title: "Dados e funil — Painel da plataforma", robots: { index: false, follow: false } };

/**
 * Dados da plataforma (Etapa 4): funil completo visita → cadastro →
 * login → briefing → criação → compra/assinatura (incluindo quem não
 * compra), todos os clientes/lojas/sites e configuração do GA4 por
 * loja/site. Sem credencial do GA4: "aguardando configuração".
 */
export default async function PlataformaDadosPage() {
  await requirePlatformPage();
  const service = createSupabaseServiceClient();
  const desde = diasAtrasIso(30);

  const [{ data: eventosData, error: eventosError }, { data: stores }, { data: projects }] = await Promise.all([
    service
      .from("platform_events")
      .select("event_name, store_id, referrer, utm_source, created_at")
      .gte("created_at", desde)
      .order("created_at", { ascending: false })
      .limit(10000),
    service.from("stores").select("id, slug, name, is_platform_owned, owner_id").order("created_at"),
    service.from("service_projects").select("id, user_id, kind, title, status, delivery_url").order("created_at", { ascending: false }).limit(200),
  ]);
  const eventos = eventosError ? [] : eventosData ?? [];
  const counts: Record<string, number> = {};
  for (const e of eventos) counts[e.event_name] = (counts[e.event_name] ?? 0) + 1;
  const funil = montarFunil(counts);
  const maxFunil = Math.max(1, ...funil.map((f) => f.total));

  const origens = new Map<string, number>();
  for (const e of eventos.filter((x) => x.event_name === "visita")) {
    const origem = e.utm_source || origemDoReferrer(e.referrer);
    origens.set(origem, (origens.get(origem) ?? 0) + 1);
  }
  const topOrigens = [...origens.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);

  // GA4 por loja/site (tolerante à migration 040 pendente).
  const ga4Loja = new Map<string, { measurement: string | null; property: string | null }>();
  const { data: ga4Stores, error: ga4StoresError } = await service.from("stores").select("id, ga4_measurement_id, ga4_property_id");
  if (!ga4StoresError) for (const r of ga4Stores ?? []) ga4Loja.set(r.id, { measurement: r.ga4_measurement_id, property: r.ga4_property_id });
  const ga4Projeto = new Map<string, { measurement: string | null; property: string | null }>();
  if (projects?.length) {
    const { data, error } = await service.from("service_projects").select("id, ga4_measurement_id, ga4_property_id").in("id", projects.map((p) => p.id));
    if (!error) for (const r of data ?? []) ga4Projeto.set(r.id, { measurement: r.ga4_measurement_id, property: r.ga4_property_id });
  }
  const credencialOk = ga4CredencialConfigurada();
  const lojasCliente = (stores ?? []).filter((s) => !s.is_platform_owned);
  const ga4ResumosLoja = await Promise.all(lojasCliente.map((s) => ga4Resumo(ga4Loja.get(s.id)?.property)));

  const visitasPorLoja = new Map<string, number>();
  for (const e of eventos) {
    if (e.event_name === "visita" && e.store_id) visitasPorLoja.set(e.store_id, (visitasPorLoja.get(e.store_id) ?? 0) + 1);
  }

  return (
    <Container className="py-8">
      <div className="dark-tech overflow-hidden rounded-3xl p-6 text-white sm:p-8">
        <p className="font-mono-label text-xs uppercase text-ciano">Dados e funil</p>
        <h1 className="mt-2 text-2xl font-semibold">Da visita à assinatura</h1>
        <p className="mt-2 max-w-2xl text-sm text-white/80">
          Últimos 30 dias, todos os clientes, lojas e sites — incluindo quem visitou e não comprou.
          GA4: {credencialOk ? "credencial configurada no servidor" : "aguardando configuração da credencial no servidor (GA4_SERVICE_ACCOUNT_EMAIL + GA4_PRIVATE_KEY)"}.
        </p>
      </div>

      <section aria-label="Funil completo" className="mt-8 rounded-3xl border border-line bg-surface p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-ink">Funil completo (30 dias)</h2>
        {eventosError && (
          <p className="mt-2 text-sm text-status-warning">Eventos aguardando a migration 040 — o funil começa a contar depois dela.</p>
        )}
        <ol className="mt-5 flex flex-col gap-3">
          {funil.map((etapa) => (
            <li key={etapa.event}>
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <span className="font-semibold text-ink">{etapa.label}</span>
                <span className="text-ink-soft">
                  <strong className="text-ink">{etapa.total}</strong>
                  {etapa.conversaoAnterior !== null && <> · {etapa.conversaoAnterior}% da etapa anterior</>}
                  {etapa.conversaoVisitas !== null && etapa.event !== "visita" && <> · {etapa.conversaoVisitas}% das visitas</>}
                </span>
              </div>
              <div className="mt-1 h-3 overflow-hidden rounded-full bg-paper" role="img" aria-label={`${etapa.label}: ${etapa.total}`}>
                <div
                  className="h-full rounded-full bg-gradient-to-r from-navy to-ciano transition-all duration-700 motion-reduce:transition-none"
                  style={{ width: `${Math.max(etapa.total ? 4 : 0, (etapa.total / maxFunil) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-xs text-ink-soft">
          Cliques medidos: {counts.clique ?? 0} · {EVENTO_LABEL.compra}: {counts.compra ?? 0} · {EVENTO_LABEL.assinatura}: {counts.assinatura ?? 0}
        </p>
      </section>

      <section aria-label="Origens das visitas" className="mt-6 rounded-3xl border border-line bg-surface p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-ink">De onde vieram as visitas</h2>
        {topOrigens.length === 0 ? (
          <p className="mt-2 text-sm text-ink-soft">Nenhuma visita medida ainda nos últimos 30 dias.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-1.5 text-sm text-ink">
            {topOrigens.map(([origem, total]) => (
              <li key={origem} className="flex justify-between gap-2"><span>{origem}</span><span className="font-medium">{total}</span></li>
            ))}
          </ul>
        )}
      </section>

      <h2 className="mt-10 text-lg font-semibold text-ink">Lojas dos clientes e GA4</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Uma propriedade GA4 por loja na conta da Vecorion: crie a propriedade no Google Analytics, cole o ID de
        medição (G-...) e o ID da propriedade aqui. O cliente vê os números na aba &quot;Dados e visitas&quot; dele.
      </p>
      <div className="mt-4 flex flex-col gap-4">
        {lojasCliente.length === 0 && <p className="text-sm text-ink-soft">Nenhuma loja de cliente ainda.</p>}
        {lojasCliente.map((store, i) => (
          <article key={store.id} className="card-tech flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-semibold text-ink">{store.name}</h3>
                <p className="text-xs text-ink-soft">/lojas/{store.slug} · {visitasPorLoja.get(store.id) ?? 0} visitas (30 dias)</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${ga4ResumosLoja[i].estado === "ok" ? "bg-status-success-bg text-status-success" : "bg-status-warning-bg text-status-warning"}`}>
                GA4: {ga4ResumosLoja[i].estado === "ok" ? `${ga4ResumosLoja[i].usuarios} usuários / 28 dias` : "aguardando configuração"}
              </span>
            </div>
            <Ga4ConfigForm alvo="loja" id={store.id} measurementId={ga4Loja.get(store.id)?.measurement ?? null} propertyId={ga4Loja.get(store.id)?.property ?? null} />
          </article>
        ))}
      </div>

      <h2 className="mt-10 text-lg font-semibold text-ink">Sites e projetos dos clientes e GA4</h2>
      <div className="mt-4 flex flex-col gap-4">
        {(projects ?? []).length === 0 && <p className="text-sm text-ink-soft">Nenhum projeto ainda.</p>}
        {(projects ?? []).map((project) => (
          <article key={project.id} className="card-tech flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5">
            <div>
              <h3 className="font-semibold text-ink">{project.title}</h3>
              <p className="text-xs text-ink-soft">
                {project.kind} · {project.status}
                {project.delivery_url && <> · <a href={project.delivery_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-navy underline">entrega</a></>}
              </p>
            </div>
            <Ga4ConfigForm alvo="projeto" id={project.id} measurementId={ga4Projeto.get(project.id)?.measurement ?? null} propertyId={ga4Projeto.get(project.id)?.property ?? null} />
          </article>
        ))}
      </div>
    </Container>
  );
}
