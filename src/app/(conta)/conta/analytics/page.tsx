import type { Metadata } from "next";
import Link from "next/link";
import { requireAuthenticatedProfile } from "@/lib/auth";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { formatCurrency } from "@/lib/format";
import { origemDoReferrer } from "@/lib/analytics/eventos";
import { ga4Resumo } from "@/lib/analytics/ga4";
import { diasAtrasIso } from "@/lib/analytics/record";

export const metadata: Metadata = { title: "Dados e visitas", robots: { index: false, follow: false } };

interface EventoRow {
  event_name: string;
  store_id: string | null;
  project_id: string | null;
  referrer: string | null;
  utm_source: string | null;
  created_at: string;
}

/**
 * Aba de dados do cliente (Etapa 4): visitas, origem, cliques e vendas
 * só dele, separados por loja/site, sem precisar entrar no Google.
 * GA4 sem propriedade/credencial = "aguardando configuração", sem
 * número inventado (valem os eventos próprios da plataforma).
 */
export default async function ContaAnalyticsPage() {
  const profile = await requireAuthenticatedProfile();
  const service = createSupabaseServiceClient();
  const desde = diasAtrasIso(30);

  const { data: memberships } = await service
    .from("store_members")
    .select("role, stores(id, slug, name, is_platform_owned)")
    .eq("user_id", profile.id);
  const stores = (memberships ?? [])
    .map((m) => (Array.isArray(m.stores) ? m.stores[0] : m.stores) as { id: string; slug: string; name: string; is_platform_owned: boolean } | null)
    .filter((s): s is NonNullable<typeof s> => Boolean(s) && !s!.is_platform_owned);

  const { data: projects } = await service
    .from("service_projects")
    .select("id, kind, title, status, delivery_url")
    .eq("user_id", profile.id)
    .in("kind", ["site", "loja", "curso"])
    .order("created_at", { ascending: false });

  // IDs do GA4 (tolerante à migration 040 pendente).
  const ga4Loja = new Map<string, { measurement: string | null; property: string | null }>();
  if (stores.length) {
    const { data, error } = await service.from("stores").select("id, ga4_measurement_id, ga4_property_id").in("id", stores.map((s) => s.id));
    if (!error) for (const row of data ?? []) ga4Loja.set(row.id, { measurement: row.ga4_measurement_id, property: row.ga4_property_id });
  }
  const ga4Projeto = new Map<string, { measurement: string | null; property: string | null }>();
  if (projects?.length) {
    const { data, error } = await service.from("service_projects").select("id, ga4_measurement_id, ga4_property_id").in("id", projects.map((p) => p.id));
    if (!error) for (const row of data ?? []) ga4Projeto.set(row.id, { measurement: row.ga4_measurement_id, property: row.ga4_property_id });
  }

  const storeIds = stores.map((s) => s.id);
  const { data: eventosData, error: eventosError } = await service
    .from("platform_events")
    .select("event_name, store_id, project_id, referrer, utm_source, created_at")
    .gte("created_at", desde)
    .or(
      [
        `user_id.eq.${profile.id}`,
        storeIds.length ? `store_id.in.(${storeIds.join(",")})` : null,
      ].filter(Boolean).join(",")
    )
    .order("created_at", { ascending: false })
    .limit(5000);
  const eventos = (eventosError ? [] : eventosData ?? []) as EventoRow[];

  const { data: orders } = storeIds.length
    ? await service.from("orders").select("store_id, total, status, created_at").in("store_id", storeIds).eq("status", "pago").gte("created_at", desde)
    : { data: [] };

  const resumo = (filtro: (e: EventoRow) => boolean) => {
    const meus = eventos.filter(filtro);
    const origens = new Map<string, number>();
    for (const e of meus.filter((x) => x.event_name === "visita")) {
      const origem = e.utm_source || origemDoReferrer(e.referrer);
      origens.set(origem, (origens.get(origem) ?? 0) + 1);
    }
    return {
      visitas: meus.filter((e) => e.event_name === "visita").length,
      cliques: meus.filter((e) => e.event_name === "clique").length,
      compras: meus.filter((e) => e.event_name === "compra").length,
      origens: [...origens.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5),
    };
  };

  const cards = [
    ...stores.map((s) => ({
      key: `loja-${s.id}`,
      titulo: s.name,
      tipo: "Loja",
      link: `/lojas/${s.slug}`,
      dados: resumo((e) => e.store_id === s.id),
      vendas: (orders ?? []).filter((o) => o.store_id === s.id),
      ga4: ga4Loja.get(s.id),
    })),
    ...(projects ?? []).map((p) => ({
      key: `projeto-${p.id}`,
      titulo: p.title,
      tipo: p.kind === "site" ? "Site" : p.kind === "curso" ? "Curso" : "Loja (contratada)",
      link: p.delivery_url,
      dados: resumo((e) => e.project_id === p.id),
      vendas: [] as { total: number }[],
      ga4: ga4Projeto.get(p.id),
    })),
  ];
  const ga4Resumos = await Promise.all(cards.map((c) => ga4Resumo(c.ga4?.property)));

  return (
    <div className="flex flex-col gap-6">
      <div className="dark-tech overflow-hidden rounded-3xl p-6 text-white sm:p-8">
        <p className="font-mono-label text-xs uppercase text-ciano">Dados e visitas</p>
        <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">Seus números, sem entrar no Google</h1>
        <p className="mt-2 max-w-xl text-sm text-white/80">
          Últimos 30 dias, separados por loja e site: visitas, origem, cliques e vendas. Só você vê os seus dados.
        </p>
      </div>

      {cards.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line p-8 text-center">
          <p className="text-sm text-ink-soft">Quando você tiver uma loja ou site, os dados aparecem aqui.</p>
          <Link href="/servicos" className="mt-3 inline-block rounded-full bg-navy px-5 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:opacity-90">
            Conhecer os serviços
          </Link>
        </div>
      )}

      {cards.map((card, i) => {
        const ga4 = ga4Resumos[i];
        const totalVendas = card.vendas.reduce((sum, o) => sum + Number(o.total), 0);
        return (
          <article key={card.key} className="card-tech animate-fade-slide flex flex-col gap-4 rounded-3xl border border-line bg-surface p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-ink">{card.titulo}</h2>
                <p className="text-xs text-ink-soft">
                  {card.tipo}
                  {card.link && <> · <a href={card.link} target="_blank" rel="noopener noreferrer" className="font-semibold text-navy underline">abrir</a></>}
                </p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${ga4.estado === "ok" ? "bg-status-success-bg text-status-success" : "bg-status-warning-bg text-status-warning"}`}>
                GA4: {ga4.estado === "ok" ? "conectado" : "aguardando configuração"}
              </span>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-sm lg:grid-cols-4">
              <div className="rounded-2xl bg-paper p-3"><dt className="text-xs text-ink-soft">Visitas (30 dias)</dt><dd className="mt-0.5 text-xl font-semibold text-ink">{card.dados.visitas}</dd></div>
              <div className="rounded-2xl bg-paper p-3"><dt className="text-xs text-ink-soft">Cliques</dt><dd className="mt-0.5 text-xl font-semibold text-ink">{card.dados.cliques}</dd></div>
              <div className="rounded-2xl bg-paper p-3"><dt className="text-xs text-ink-soft">Vendas pagas</dt><dd className="mt-0.5 text-xl font-semibold text-ink">{card.vendas.length || card.dados.compras}</dd></div>
              <div className="rounded-2xl bg-paper p-3"><dt className="text-xs text-ink-soft">Valor vendido</dt><dd className="mt-0.5 text-xl font-semibold text-ink">{formatCurrency(totalVendas)}</dd></div>
            </dl>

            {card.dados.origens.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">De onde vieram as visitas</p>
                <ul className="mt-2 flex flex-col gap-1 text-sm text-ink">
                  {card.dados.origens.map(([origem, total]) => (
                    <li key={origem} className="flex justify-between gap-2"><span>{origem}</span><span className="font-medium">{total}</span></li>
                  ))}
                </ul>
              </div>
            )}

            {ga4.estado === "ok" ? (
              <p className="rounded-2xl bg-status-success-bg/60 p-4 text-sm text-ink">
                Google Analytics (28 dias): <strong>{ga4.usuarios}</strong> usuários · <strong>{ga4.sessoes}</strong> sessões ·{" "}
                <strong>{ga4.conversoes}</strong> conversões.
              </p>
            ) : (
              <p className="rounded-2xl bg-paper p-4 text-sm text-ink-soft">
                Google Analytics aguardando configuração: {ga4.detalhe} Os números acima são os eventos medidos
                direto no sistema Vecorion.
              </p>
            )}
          </article>
        );
      })}
    </div>
  );
}
