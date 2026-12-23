import Link from "next/link";
import { requireAuthenticatedProfile } from "@/lib/auth";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { BRIEF_STATUS_LABEL, type BriefKind, type BriefStatus } from "@/lib/briefing/schema";
import ShareLinkButtons from "@/components/conta/ShareLinkButtons";
import ReferenceUploader from "@/components/conta/ReferenceUploader";
import DecisaoEntrega from "@/components/conta/DecisaoEntrega";
import { formatarReais, primeiroMesCents } from "@/data/servicos";
import {
  ASSINATURA_STATUS_LABEL,
  ETAPAS_PEDIDO,
  PIX_AUTOMATICO_LABEL,
  etapaIndice,
  etapaLabel,
  mensalCentsDe,
  valorParaComecar,
} from "@/lib/billing/contratacao";

type FileRow = { id: string; brief_id: string; kind: string; url: string; media_type: string; name: string | null };
type ProjectRow = {
  id: string;
  legacy_brief_id: string;
  status: string;
  current_version: number;
  package_amount_cents: number | null;
  quote_note: string | null;
  delivery_url: string | null;
  delivery_og_image_url: string | null;
  delivery_note: string | null;
  client_decision: string | null;
};

const TITLE: Record<BriefKind, { plural: string; novo: string; novoHref: string; vazio: string }> = {
  loja: { plural: "Minha loja virtual", novo: "Contratar loja virtual", novoHref: "/servicos/loja-virtual", vazio: "Você ainda não contratou uma loja virtual." },
  site: { plural: "Meus sites", novo: "Pedir um site", novoHref: "/servicos/site", vazio: "Você ainda não pediu nenhum site." },
  imagens: { plural: "Minhas imagens", novo: "Pedir imagens ou banners", novoHref: "/servicos/imagens-videos", vazio: "Você ainda não pediu imagens." },
  videos: { plural: "Meus vídeos", novo: "Pedir um vídeo", novoHref: "/servicos/imagens-videos", vazio: "Você ainda não pediu nenhum vídeo." },
};

function FileThumb({ f }: { f: FileRow }) {
  if (f.media_type === "imagem") {
    // eslint-disable-next-line @next/next/no-img-element
    return <a href={f.url} target="_blank" rel="noopener noreferrer"><img src={f.url} alt={f.name ?? "Imagem"} className="h-28 w-28 rounded-xl border border-line object-cover" /></a>;
  }
  if (f.media_type === "video") {
    return <video src={f.url} controls preload="metadata" className="h-28 w-44 rounded-xl border border-line bg-black object-cover" />;
  }
  return <a href={f.url} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-line px-3 py-2 text-xs font-medium text-navy underline">{f.name ?? "Abrir arquivo"}</a>;
}

/** Passo a passo do card: análise → produção → conferir → pronto/publicado. */
function Etapas({ status }: { status: string }) {
  const atual = etapaIndice(status);
  if (atual < 0) return <p className="text-sm text-ink-soft">Pedido encerrado.</p>;
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-2" aria-label={`Etapa atual: ${etapaLabel(status)}`}>
      {ETAPAS_PEDIDO.map((etapa, i) => (
        <li key={etapa.status} className="flex items-center gap-2">
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              i === atual
                ? "bg-navy text-white shadow-sm"
                : i < atual
                  ? "bg-status-success-bg text-status-success"
                  : "bg-paper text-ink-soft"
            }`}
            aria-current={i === atual ? "step" : undefined}
          >
            {etapa.label}
          </span>
          {i < ETAPAS_PEDIDO.length - 1 && <span aria-hidden="true" className="text-ink-soft">→</span>}
        </li>
      ))}
    </ol>
  );
}

/**
 * Card do pedido na área do cliente (Etapa 2): mesmo status do painel de
 * briefings, pagamento/assinatura, entrega dentro do card e, para
 * imagens/vídeos, confirmação ou pedido de ajuste.
 */
export default async function MeusPedidosServico({ kind }: { kind: BriefKind }) {
  const profile = await requireAuthenticatedProfile();
  const service = createSupabaseServiceClient();
  const { data: briefs } = await service
    .from("service_briefs")
    .select("id, description, business, status, references_text, deadline, site_slug, released_at, created_at")
    .eq("user_id", profile.id)
    .eq("kind", kind)
    .order("created_at", { ascending: false });
  const ids = (briefs ?? []).map((b) => b.id);
  const { data: files } = ids.length
    ? await service.from("brief_files").select("id, brief_id, kind, url, media_type, name").in("brief_id", ids).order("created_at")
    : { data: [] as FileRow[] };

  let projects: ProjectRow[] = [];
  if (ids.length) {
    const query = await service
      .from("service_projects")
      .select("id, legacy_brief_id, status, current_version, package_amount_cents, quote_note, delivery_url, delivery_og_image_url, delivery_note, client_decision")
      .in("legacy_brief_id", ids);
    if (query.error) {
      // Migration 038 pendente: card continua com as colunas antigas.
      const fallback = await service
        .from("service_projects")
        .select("id, legacy_brief_id, status, current_version")
        .in("legacy_brief_id", ids);
      projects = (fallback.data ?? []).map((p) => ({
        ...p,
        package_amount_cents: null,
        quote_note: null,
        delivery_url: null,
        delivery_og_image_url: null,
        delivery_note: null,
        client_decision: null,
      }));
    } else {
      projects = (query.data ?? []) as ProjectRow[];
    }
  }
  const projectIds = projects.map((p) => p.id);
  const [{ data: subscriptions }, { data: payments }] = projectIds.length
    ? await Promise.all([
        service
          .from("service_subscriptions")
          .select("project_id, status, monthly_amount_cents, first_month_amount_cents, next_charge_at, pix_automatico_status")
          .in("project_id", projectIds),
        service.from("service_payments").select("project_id, kind, status, amount_cents").in("project_id", projectIds),
      ])
    : [{ data: [] }, { data: [] }];

  const projectOf = (briefId: string) => projects.find((p) => p.legacy_brief_id === briefId);
  const byBrief = (id: string, k: string) => ((files ?? []) as FileRow[]).filter((f) => f.brief_id === id && f.kind === k);
  const t = TITLE[kind];
  const mensal = mensalCentsDe(kind);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold text-ink">{t.plural}</h2>
        <Link href={t.novoHref} className="rounded-full bg-navy px-5 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:opacity-90">{t.novo}</Link>
      </div>

      {(briefs ?? []).length === 0 && (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center">
          <p className="text-sm text-ink-soft">{t.vazio}</p>
          {mensal !== null && (
            <p className="mt-2 text-sm font-semibold text-navy">
              1º mês {formatarReais(primeiroMesCents(mensal))} (90% OFF) · depois {formatarReais(mensal)}/mês
            </p>
          )}
        </div>
      )}

      {(briefs ?? []).map((b) => {
        const entregas = byBrief(b.id, "entrega");
        const refs = byBrief(b.id, "referencia");
        const project = projectOf(b.id);
        const status = project?.status ?? (b.released_at ? "publicado" : b.status === "novo" ? "briefing" : "producao");
        const released = Boolean(b.released_at) || status === "aprovacao" || status === "publicado";
        const subscription = (subscriptions ?? []).find((s) => s.project_id === project?.id);
        const projectPayments = (payments ?? []).filter((p) => p.project_id === project?.id);
        const valor = project ? valorParaComecar(kind, project.package_amount_cents) : null;
        const pago = valor ? projectPayments.some((p) => p.kind === valor.tipo && p.status === "pago") : false;
        const pacote = kind === "imagens" || kind === "videos";

        return (
          <article key={b.id} className="animate-fade-slide flex flex-col gap-4 rounded-3xl border border-line bg-surface p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ink">
                {b.business || t.plural}{" "}
                <span className="font-normal text-ink-soft">· pedido de {new Date(b.created_at).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</span>
              </p>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${released ? "bg-status-success-bg text-status-success" : "bg-status-warning-bg text-status-warning"}`}>
                {project ? etapaLabel(status) : released ? "Entregue" : BRIEF_STATUS_LABEL[b.status as BriefStatus]}
              </span>
            </div>

            {project && <Etapas status={status} />}

            {/* Pagamento / assinatura */}
            {project && valor && !pago && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ciano/40 bg-navy-deep p-4 text-white">
                <p className="text-sm">
                  {valor.tipo === "primeiro_mes" ? (
                    <>
                      <strong className="text-ciano">1º mês {formatarReais(valor.amountCents)} (90% OFF)</strong>
                      {mensal !== null && <> · depois {formatarReais(mensal)}/mês no Pix Automático</>}
                    </>
                  ) : (
                    <>
                      <strong className="text-ciano">Pacote: {formatarReais(valor.amountCents)}</strong>
                      {project.quote_note ? <> · {project.quote_note}</> : null}
                    </>
                  )}
                </p>
                <Link
                  href={`/conta/projetos/${project.id}/pagamento`}
                  className="rounded-full bg-ciano px-5 py-2.5 text-sm font-bold text-navy-deep transition hover:-translate-y-0.5 hover:opacity-90"
                >
                  Pagar no Pix
                </Link>
              </div>
            )}
            {project && pacote && !valor && (
              <p className="rounded-2xl bg-paper p-4 text-sm text-ink-soft">
                Briefing em análise: a Vecorion está fechando o valor do pacote. Ele aparece aqui para você aprovar e
                pagar no Pix antes da produção.
              </p>
            )}
            {subscription && (
              <p className="text-xs leading-relaxed text-ink-soft">
                Assinatura: {ASSINATURA_STATUS_LABEL[subscription.status] ?? subscription.status}
                {" "}· {formatarReais(subscription.monthly_amount_cents)}/mês
                {subscription.next_charge_at
                  ? ` · próxima cobrança em ${new Date(`${subscription.next_charge_at}T12:00:00Z`).toLocaleDateString("pt-BR")}`
                  : ""}
                {" "}· {PIX_AUTOMATICO_LABEL[subscription.pix_automatico_status] ?? subscription.pix_automatico_status}
              </p>
            )}

            <p className="line-clamp-4 whitespace-pre-line text-sm text-ink">{b.description}</p>
            {project && (
              <Link href={`/conta/projetos/${project.id}`} className="self-start text-sm font-semibold text-navy hover:underline">
                Ver briefing e versões (versão {project.current_version})
              </Link>
            )}

            {/* Entrega dentro do card */}
            {released ? (
              <div className="flex flex-col gap-3 rounded-2xl bg-status-success-bg/60 p-4">
                <p className="text-sm font-semibold text-ink">
                  {status === "aprovacao" ? "Sua entrega está pronta para conferir" : "Sua entrega está pronta"}
                </p>
                {project?.delivery_og_image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={project.delivery_og_image_url} alt="Ícone da entrega" className="h-24 w-24 rounded-2xl border border-line object-cover" />
                )}
                {kind === "site" && b.site_slug && <ShareLinkButtons path={`/sites/${b.site_slug}`} />}
                {project?.delivery_url && (
                  <p className="text-sm">
                    <a href={project.delivery_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-navy underline">
                      Abrir a entrega
                    </a>{" "}
                    <span className="break-all text-ink-soft">{project.delivery_url}</span>
                  </p>
                )}
                {kind === "loja" && (
                  <p className="flex flex-wrap gap-3 text-sm">
                    <Link href="/conta/lojas" className="font-semibold text-navy underline">Minhas lojas</Link>
                    <Link href="/criar-loja" className="font-semibold text-navy underline">Criar/acessar o cadastro da loja</Link>
                  </p>
                )}
                {project?.delivery_note && <p className="whitespace-pre-line text-sm text-ink">{project.delivery_note}</p>}
                {entregas.length > 0 && <div className="flex flex-wrap gap-3">{entregas.map((f) => <FileThumb key={f.id} f={f} />)}</div>}
                {pacote && project && <DecisaoEntrega projectId={project.id} decision={project.client_decision} />}
              </div>
            ) : (
              <p className="rounded-2xl bg-paper p-4 text-sm text-ink-soft">
                {status === "briefing"
                  ? "Seu briefing está em análise. Depois do pagamento, a Vecorion começa a produção e a entrega aparece aqui."
                  : "Estamos trabalhando no seu pedido. Quando ficar pronto, a entrega aparece aqui."}
              </p>
            )}

            {(refs.length > 0 || b.references_text) && (
              <div className="flex flex-col gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Suas referências</p>
                {b.references_text && <p className="whitespace-pre-line text-sm text-ink">{b.references_text}</p>}
                {refs.length > 0 && <div className="flex flex-wrap gap-3">{refs.map((f) => <FileThumb key={f.id} f={f} />)}</div>}
              </div>
            )}
            {!released && <ReferenceUploader briefId={b.id} />}
          </article>
        );
      })}
    </div>
  );
}
