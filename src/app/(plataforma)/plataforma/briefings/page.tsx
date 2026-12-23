import type { Metadata } from "next";
import Container from "@/components/ui/Container";
import { requirePlatformPage } from "@/lib/platform";
import BriefingsList, { type BriefRow } from "@/components/plataforma/BriefingsList";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { BRIEF_LABEL, whatsappLink, type BriefKind, type BriefStatus } from "@/lib/briefing/schema";
import PrecosConfiguraveis from "@/components/plataforma/PrecosConfiguraveis";
import { getPrecosConfigurados } from "@/lib/billing/precos-servicos";

export const metadata: Metadata = { title: "Painel de briefings", robots: { index: false, follow: false } };

export default async function PlataformaBriefingsPage() {
  await requirePlatformPage();
  const service = createSupabaseServiceClient();
  const { data } = await service
    .from("service_briefs")
    .select("id, kind, name, whatsapp, email, business, description, references_text, deadline, status, created_at")
    .order("created_at", { ascending: false })
    .limit(200);

  // Contratação de cada briefing: etapa do projeto, pagamento e assinatura.
  const briefIds = (data ?? []).map((b) => b.id);
  const { data: projects } = briefIds.length
    ? await service.from("service_projects").select("id, legacy_brief_id, status").in("legacy_brief_id", briefIds)
    : { data: [] as { id: string; legacy_brief_id: string; status: string }[] };
  const projectIds = (projects ?? []).map((pr) => pr.id);
  const [{ data: subscriptions }, { data: payments }] = projectIds.length
    ? await Promise.all([
        service.from("service_subscriptions").select("project_id, status, pix_automatico_status").in("project_id", projectIds),
        service.from("service_payments").select("project_id, status, kind").in("project_id", projectIds).order("created_at", { ascending: false }),
      ])
    : [{ data: [] }, { data: [] }];
  const contratacaoDe = (briefId: string) => {
    const project = (projects ?? []).find((pr) => pr.legacy_brief_id === briefId);
    if (!project) return { etapa: null, pagamento: null, assinatura: null };
    const sub = (subscriptions ?? []).find((x) => x.project_id === project.id);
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

  return (
    <section className="py-10">
      <Container>
        <p className="text-xs font-semibold uppercase tracking-wide text-navy">Plataforma</p>
        <h1 className="mt-2 text-3xl font-semibold text-ink">Painel de briefings</h1>
        <p className="mt-2 text-sm text-ink-soft">Briefings de todos os serviços (loja, site, imagens, vídeos, redes sociais, anúncios, robô e curso), com pagamento, assinatura e etapa de cada cliente. {novos} novo(s).</p>
        <div className="mt-8">
          <PrecosConfiguraveis precos={await getPrecosConfigurados()} />
        </div>
        <div className="mt-8">
          <BriefingsList briefs={briefs} />
        </div>
      </Container>
    </section>
  );
}
