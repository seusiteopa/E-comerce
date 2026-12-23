import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Container from "@/components/ui/Container";
import { requirePlatformPage } from "@/lib/platform";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import BriefDeliveryPanel, { type DeliveryFile } from "@/components/plataforma/BriefDeliveryPanel";
import ProjectStageControl from "@/components/plataforma/ProjectStageControl";
import ContratacaoPanel, { type ContratacaoInfo } from "@/components/plataforma/ContratacaoPanel";
import ServicoRegistrosPanel, { type RegistrosInfo } from "@/components/plataforma/ServicoRegistrosPanel";
import { BRIEF_LABEL, whatsappLink, type BriefKind } from "@/lib/briefing/schema";

export const metadata: Metadata = { title: "Entrega do pedido", robots: { index: false, follow: false } };

export default async function PlataformaBriefDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePlatformPage();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const service = createSupabaseServiceClient();
  const { data: brief } = await service
    .from("service_briefs")
    .select("id, kind, name, whatsapp, email, business, description, references_text, deadline, status, site_slug, delivery_html, released_at, created_at")
    .eq("id", id)
    .maybeSingle();
  if (!brief) notFound();
  const { data: files } = await service.from("brief_files").select("id, kind, url, media_type, name").eq("brief_id", id).order("created_at");
  const projectQuery = await service
    .from("service_projects")
    .select("id, kind, status, current_version, production_version, package_amount_cents, quote_note, delivery_url, delivery_og_image_url, delivery_note, client_decision, client_decision_note, robot_state, robot_interval_minutes, robot_tested_at, robot_test_note")
    .eq("legacy_brief_id", id)
    .maybeSingle();
  // Migration 038 pendente: volta às colunas antigas sem quebrar o painel.
  const project = projectQuery.error
    ? (await service.from("service_projects").select("id, kind, status, current_version, production_version").eq("legacy_brief_id", id).maybeSingle()).data
    : projectQuery.data;
  let contratacao: ContratacaoInfo | null = null;
  if (project) {
    const [{ data: subscription }, { data: payments }] = await Promise.all([
      service
        .from("service_subscriptions")
        .select("id, status, monthly_amount_cents, first_month_amount_cents, first_month_paid_at, next_charge_at, pix_automatico_status, consent_at")
        .eq("project_id", project.id)
        .eq("service_kind", project.kind)
        .maybeSingle(),
      service
        .from("service_payments")
        .select("id, kind, amount_cents, status, paid_at")
        .eq("project_id", project.id)
        .order("created_at", { ascending: false }),
    ]);
    contratacao = {
      projectId: project.id,
      kind: project.kind,
      packageAmountCents: ((project as Record<string, unknown>).package_amount_cents as never) ?? null,
      quoteNote: ((project as Record<string, unknown>).quote_note as never) ?? null,
      deliveryUrl: ((project as Record<string, unknown>).delivery_url as never) ?? null,
      deliveryOgImageUrl: ((project as Record<string, unknown>).delivery_og_image_url as never) ?? null,
      deliveryNote: ((project as Record<string, unknown>).delivery_note as never) ?? null,
      clientDecision: ((project as Record<string, unknown>).client_decision as never) ?? null,
      clientDecisionNote: ((project as Record<string, unknown>).client_decision_note as never) ?? null,
      subscription: subscription
        ? {
            id: subscription.id,
            status: subscription.status,
            monthlyAmountCents: subscription.monthly_amount_cents,
            firstMonthAmountCents: subscription.first_month_amount_cents,
            firstMonthPaidAt: subscription.first_month_paid_at,
            nextChargeAt: subscription.next_charge_at,
            pixAutomaticoStatus: subscription.pix_automatico_status,
            consentAt: subscription.consent_at,
          }
        : null,
      payments: (payments ?? []).map((pay) => ({
        id: pay.id,
        kind: pay.kind,
        amountCents: pay.amount_cents,
        status: pay.status,
        paidAt: pay.paid_at,
      })),
    };
  }
  // Etapa 3: calendário, acessos autorizados e estado do robô (tolerante à 039 pendente).
  let registros: RegistrosInfo | null = null;
  if (project) {
    const [cal, acc] = await Promise.all([
      service.from("service_calendar_items").select("id, scheduled_for, item_type, channel, title, status").eq("project_id", project.id).order("scheduled_for"),
      service.from("service_access_records").select("id, provider, account_label, access_role, status").eq("project_id", project.id).order("created_at"),
    ]);
    const pr = project as Record<string, unknown>;
    registros = {
      projectId: project.id,
      kind: project.kind,
      calendar: (cal.error ? [] : cal.data ?? []).map((c) => ({
        id: c.id, scheduledFor: c.scheduled_for, itemType: c.item_type, channel: c.channel, title: c.title, status: c.status,
      })),
      accesses: (acc.error ? [] : acc.data ?? []).map((a) => ({
        id: a.id, provider: a.provider, accountLabel: a.account_label, accessRole: a.access_role, status: a.status,
      })),
      robot: project.kind === "robo"
        ? {
            estado: (pr.robot_state as string) ?? "nao_configurado",
            intervaloMinutos: (pr.robot_interval_minutes as number) ?? null,
            testadoEm: (pr.robot_tested_at as string) ?? null,
            notaTeste: (pr.robot_test_note as string) ?? null,
          }
        : null,
    };
  }
  const entregas = (files ?? []).filter((f) => f.kind === "entrega") as DeliveryFile[];
  const refs = (files ?? []).filter((f) => f.kind === "referencia") as DeliveryFile[];

  return (
    <section className="py-10">
      <Container className="max-w-3xl">
        <Link href="/plataforma/briefings" className="text-sm font-semibold text-navy hover:underline">← Painel de briefings</Link>
        <h1 className="mt-3 text-2xl font-semibold text-ink">{BRIEF_LABEL[brief.kind as BriefKind] ?? brief.kind} · {brief.name}{brief.business ? ` (${brief.business})` : ""}</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Pedido de {new Date(brief.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}{brief.deadline ? ` · prazo: ${brief.deadline}` : ""} ·{" "}
          <a href={whatsappLink(brief.whatsapp)} target="_blank" rel="noopener noreferrer" className="font-semibold text-navy underline">Chamar no WhatsApp</a>
        </p>

        <div className="mt-6 rounded-2xl border border-line bg-surface p-5">
          <h2 className="text-base font-semibold text-ink">O que o cliente pediu</h2>
          <p className="mt-2 whitespace-pre-line text-sm text-ink">{brief.description}</p>
          {brief.references_text && <p className="mt-3 whitespace-pre-line text-sm text-ink-soft">Referências: {brief.references_text}</p>}
          {refs.length > 0 && (
            <ul className="mt-3 flex flex-col gap-1 text-sm">
              {refs.map((f) => (
                <li key={f.id}><a href={f.url} target="_blank" rel="noopener noreferrer" className="text-navy underline">{f.name ?? f.url}</a></li>
              ))}
            </ul>
          )}
        </div>

        {project && (
          <div className="mt-6">
            <ProjectStageControl projectId={project.id} stage={project.status} currentVersion={project.current_version} productionVersion={project.production_version} />
          </div>
        )}

        {contratacao && (
          <div className="mt-6">
            <ContratacaoPanel info={contratacao} />
          </div>
        )}

        {registros && (
          <div className="mt-6">
            <ServicoRegistrosPanel info={registros} />
          </div>
        )}

        <div className="mt-6">
          <BriefDeliveryPanel
            briefId={brief.id}
            kind={brief.kind}
            siteSlug={brief.site_slug}
            hasSiteFile={Boolean(brief.delivery_html)}
            released={Boolean(brief.released_at)}
            entregas={entregas}
          />
        </div>
        {brief.site_slug && (
          <p className="mt-6 text-sm text-ink-soft">
            Endereço do site: <a href={`/sites/${brief.site_slug}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-navy underline">/sites/{brief.site_slug}</a>
            {brief.released_at ? "" : " (só abre para o público depois de liberar)"}
          </p>
        )}
      </Container>
    </section>
  );
}
