import type { Metadata } from "next";
import Container from "@/components/ui/Container";
import { requirePlatformPage } from "@/lib/platform";
import BriefingsList, { type BriefRow } from "@/components/plataforma/BriefingsList";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { BRIEF_LABEL, whatsappLink, type BriefKind, type BriefStatus } from "@/lib/briefing/schema";
import PrecosConfiguraveis from "@/components/plataforma/PrecosConfiguraveis";
import { getPrecosApp, getPrecosConfigurados } from "@/lib/billing/precos-servicos";
import LancarPedidoExistente from "@/components/plataforma/LancarPedidoExistente";
import ConvidarClienteForm from "@/components/ConvidarClienteForm";
import PedidosAplicativos, { type PedidoApp, type PedidoDominio } from "@/components/plataforma/PedidosAplicativos";
import { APP_ESTADO_LABEL } from "@/lib/apps/aplicativos";
import { comEstado, CLIENT_APP_SELECT, type ClientAppRow } from "@/lib/apps/aplicativos-service";

export const metadata: Metadata = { title: "Pedidos de serviços", robots: { index: false, follow: false } };

export default async function PlataformaBriefingsPage({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  const { tipo } = await searchParams;
  await requirePlatformPage();
  const service = createSupabaseServiceClient();
  const tipoValido = tipo && tipo in BRIEF_LABEL ? (tipo as BriefKind) : null;
  let query = service
    .from("service_briefs")
    .select("id, kind, name, whatsapp, email, business, description, references_text, deadline, status, created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  if (tipoValido) query = query.eq("kind", tipoValido);
  const { data } = await query;

  // Contratação de cada briefing: etapa do projeto, pagamento e assinatura.
  const briefIds = (data ?? []).map((b) => b.id);
  const { data: projects } = briefIds.length
    ? await service.from("service_projects").select("id, legacy_brief_id, status").in("legacy_brief_id", briefIds)
    : { data: [] as { id: string; legacy_brief_id: string; status: string }[] };
  const projectIds = (projects ?? []).map((pr) => pr.id);
  const [{ data: subscriptions }, { data: payments }] = projectIds.length
    ? await Promise.all([
        service.from("service_subscriptions").select("project_id, service_kind, status, pix_automatico_status").in("project_id", projectIds),
        service.from("service_payments").select("project_id, status, kind").in("project_id", projectIds).order("created_at", { ascending: false }),
      ])
    : [{ data: [] }, { data: [] }];
  const contratacaoDe = (briefId: string) => {
    const project = (projects ?? []).find((pr) => pr.legacy_brief_id === briefId);
    if (!project) return { etapa: null, pagamento: null, assinatura: null };
    const sub = (subscriptions ?? []).find((x) => x.project_id === project.id && x.service_kind !== "app");
    const pays = (payments ?? []).filter((x) => x.project_id === project.id);
    const pagamento = pays.some((x) => x.status === "pago")
      ? "Pago"
      : pays.some((x) => x.status === "pendente")
        ? "Aguardando pagamento"
        : "Sem pagamento gerado";
    return {
      etapa: project.status,
      pagamento,
      assinatura: sub ? sub.status : null,
    };
  };

  const briefs: BriefRow[] = (data ?? []).map((b) => ({
    id: b.id,
    kindLabel: BRIEF_LABEL[b.kind as BriefKind] ?? b.kind,
    name: b.name,
    whatsapp: b.whatsapp,
    whatsappUrl: whatsappLink(b.whatsapp),
    email: b.email,
    business: b.business,
    description: b.description,
    references_text: b.references_text,
    deadline: b.deadline,
    status: b.status as BriefStatus,
    created_at: b.created_at,
    ...contratacaoDe(b.id),
  }));
  const novos = briefs.filter((b) => b.status === "novo").length;

  // Etapa 5: aplicativos transformados (APK/Play Store) e domínios próprios.
  // Tolerante à migration 041 pendente: listas vazias sem quebrar o painel.
  const appsQuery = await service.from("client_apps").select(CLIENT_APP_SELECT).order("created_at", { ascending: false }).limit(200);
  const appsComEstado = appsQuery.error ? [] : await comEstado((appsQuery.data ?? []) as ClientAppRow[]);
  const donoIds = [...new Set(appsComEstado.map((a) => a.app.user_id))];
  const { data: donos } = donoIds.length
    ? await service.from("profiles").select("id, full_name").in("id", donoIds)
    : { data: [] as { id: string; full_name: string | null }[] };
  const nomeDono = new Map((donos ?? []).map((d) => [d.id, d.full_name ?? "Cliente"]));
  const pedidosApps: PedidoApp[] = appsComEstado.map(({ app, estado }) => ({
    id: app.id,
    name: app.name,
    slug: app.slug,
    tipo: app.store_id ? "loja" : "site",
    cliente: nomeDono.get(app.user_id) ?? "Cliente",
    estadoAssinatura: APP_ESTADO_LABEL[estado],
    apkStatus: app.apk_status,
    apkUrl: app.apk_url,
    playStoreStatus: app.play_store_status,
    playStoreUrl: app.play_store_url,
    playStorePago: Boolean(app.play_store_paid_at),
    targetPath: app.target_path,
  }));
  const [dominiosLojas, dominiosSites] = await Promise.all([
    service.from("stores").select("id, name, custom_domain_requested, custom_domain_status").not("custom_domain_requested", "is", null).neq("custom_domain_status", "ativo"),
    service.from("service_projects").select("id, title, custom_domain_requested, custom_domain_status").not("custom_domain_requested", "is", null).neq("custom_domain_status", "ativo"),
  ]);
  const pedidosDominios: PedidoDominio[] = [
    ...(dominiosLojas.error ? [] : (dominiosLojas.data ?? []).map((d) => ({
      storeId: d.id, nome: `Loja ${d.name}`, dominio: d.custom_domain_requested as string, status: d.custom_domain_status ?? "aguardando_dns",
    }))),
    ...(dominiosSites.error ? [] : (dominiosSites.data ?? []).map((d) => ({
      projectId: d.id, nome: `Site ${d.title}`, dominio: d.custom_domain_requested as string, status: d.custom_domain_status ?? "aguardando_dns",
    }))),
  ];

  return (
    <section className="py-10">
      <Container>
        <p className="text-xs font-semibold uppercase tracking-wide text-navy">Plataforma</p>
        <h1 className="mt-2 text-3xl font-semibold text-ink">{tipoValido ? `Pedidos de ${BRIEF_LABEL[tipoValido].toLowerCase()}` : "Pedidos de serviços"}</h1>
        <p className="mt-2 text-sm text-ink-soft">Briefings de todos os serviços (loja, site, imagens, vídeos, redes sociais, anúncios, robô e curso), com pagamento, assinatura e etapa de cada cliente. {novos} novo(s).</p>
        {!tipoValido && (
          <>
            <div className="mt-8">
              <PrecosConfiguraveis precos={await getPrecosConfigurados()} precosApp={await getPrecosApp()} />
            </div>
            <div className="mt-8">
              <PedidosAplicativos apps={pedidosApps} dominios={pedidosDominios} />
            </div>
            <div className="mt-8">
              <LancarPedidoExistente />
            </div>
            <div className="mt-8">
              <ConvidarClienteForm />
            </div>
          </>
        )}
        <div className="mt-8">
          <BriefingsList briefs={briefs} />
        </div>
      </Container>
    </section>
  );
}
