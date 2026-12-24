import Link from "next/link";
import { getAuthenticatedEmail, requireAuthenticatedProfile } from "@/lib/auth";
import { ehAdminPlataforma, mesclarBriefsSemDuplicar, vincularBriefsSemContaPorEmail } from "@/lib/conta/briefs";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { BRIEF_STATUS_LABEL, type BriefKind, type BriefStatus } from "@/lib/briefing/schema";
import ShareLinkButtons from "@/components/conta/ShareLinkButtons";
import ReferenceUploader from "@/components/conta/ReferenceUploader";
import DecisaoEntrega from "@/components/conta/DecisaoEntrega";
import { formatarReais, primeiroMesCents } from "@/data/servicos";
import {
  ACESSO_PROVEDOR_LABEL,
  ACESSO_STATUS_LABEL,
  ASSINATURA_STATUS_LABEL,
  CALENDARIO_STATUS_LABEL,
  CALENDARIO_TIPO_LABEL,
  ETAPAS_PEDIDO,
  PIX_AUTOMATICO_LABEL,
  ROBO_ESTADO_LABEL,
  etapaIndice,
  etapaLabel,
  investimentoDoBriefing,
  mensalCentsDe,
  valorParaComecar,
  type MensalOpts,
} from "@/lib/billing/contratacao";
import { getPrecosApp, getPrecosConfigurados } from "@/lib/billing/precos-servicos";
import TransformarEmApp from "@/components/conta/TransformarEmApp";
import { listMyApps, resumoDoApp } from "@/lib/apps/aplicativos-service";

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
  robot_state?: string | null;
  robot_interval_minutes?: number | null;
  robot_tested_at?: string | null;
  robot_test_note?: string | null;
  custom_domain?: string | null;
  custom_domain_requested?: string | null;
  custom_domain_status?: string | null;
};

type CalendarRow = { id: string; project_id: string; scheduled_for: string; item_type: string; channel: string | null; title: string; status: string };
type AccessRow = { id: string; project_id: string; provider: string; account_label: string; access_role: string | null; status: string };

const TITLE: Record<BriefKind, { plural: string; novo: string; novoHref: string; vazio: string }> = {
  loja: { plural: "Minha loja virtual", novo: "Contratar loja virtual", novoHref: "/servicos/loja-virtual", vazio: "Você ainda não contratou uma loja virtual." },
  site: { plural: "Meus sites", novo: "Pedir um site", novoHref: "/servicos/site", vazio: "Você ainda não pediu nenhum site." },
  imagens: { plural: "Minhas imagens", novo: "Pedir imagens ou banners", novoHref: "/servicos/imagens-videos", vazio: "Você ainda não pediu imagens." },
  videos: { plural: "Meus vídeos", novo: "Pedir um vídeo", novoHref: "/servicos/imagens-videos", vazio: "Você ainda não pediu nenhum vídeo." },
  "redes-sociais": { plural: "Minhas redes sociais", novo: "Contratar redes sociais", novoHref: "/servicos/redes-sociais", vazio: "Você ainda não contratou o pacote de redes sociais (30 Stories, 16 posts e 12 Reels/mês)." },
  "gestao-anuncios": { plural: "Gestão de anúncios", novo: "Contratar gestão de anúncios", novoHref: "/servicos/gestao-anuncios", vazio: "Você ainda não contratou a gestão de anúncios (20% do investimento em mídia)." },
  robo: { plural: "Meu robô Instagram + WhatsApp", novo: "Pedir meu robô", novoHref: "/servicos/robo", vazio: "Você ainda não pediu o robô Instagram + WhatsApp." },
  curso: { plural: "Meus cursos", novo: "Criar meu curso", novoHref: "/servicos/curso", vazio: "Você ainda não pediu a criação de um curso." },
};

/** Mídia guardada na área do cliente, sempre baixável (Etapa 4). */
function FileThumb({ f }: { f: FileRow }) {
  return (
    <figure className="flex flex-col items-start gap-1.5">
      {f.media_type === "imagem" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <a href={f.url} target="_blank" rel="noopener noreferrer"><img src={f.url} alt={f.name ?? "Imagem"} className="h-28 w-28 rounded-xl border border-line object-cover transition hover:-translate-y-0.5 hover:shadow-md" /></a>
      ) : f.media_type === "video" ? (
        <video src={f.url} controls preload="metadata" className="h-28 w-44 rounded-xl border border-line bg-black object-cover" />
      ) : (
        <a href={f.url} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-line px-3 py-2 text-xs font-medium text-navy underline">{f.name ?? "Abrir arquivo"}</a>
      )}
      <a href={f.url} download={f.name ?? undefined} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-navy underline">
        Baixar{f.name ? ` ${f.name}` : ""}
      </a>
    </figure>
  );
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
  // Site/pedido cadastrado pelo admin com o e-mail do cliente e sem conta:
  // vincula à conta logada (mesmo e-mail) para aparecer aqui, sem duplicar.
  await vincularBriefsSemContaPorEmail(service, profile.id, await getAuthenticatedEmail());
  const selectBriefs = "id, description, business, status, references_text, deadline, site_slug, released_at, created_at";
  const { data: meusBriefs } = await service
    .from("service_briefs")
    .select(selectBriefs)
    .eq("user_id", profile.id)
    .eq("kind", kind)
    .order("created_at", { ascending: false });
  // Admin da plataforma também vê em Minha conta → Sites os sites já
  // cadastrados/liberados ainda sem conta de cliente (ex.: site dele mesmo
  // lançado pelo painel). Só leitura nesta lista: nada é transferido nem
  // duplicado; quando o cliente entra com o e-mail, o site passa a ser dele.
  let briefs = meusBriefs ?? [];
  if (kind === "site" && (await ehAdminPlataforma(service, profile.id))) {
    const { data: todosSites } = await service
      .from("service_briefs")
      .select(selectBriefs)
      .eq("kind", "site")
      .order("created_at", { ascending: false });
    briefs = mesclarBriefsSemDuplicar(briefs, todosSites ?? []);
  }
  const ids = (briefs ?? []).map((b) => b.id);
  const { data: files } = ids.length
    ? await service.from("brief_files").select("id, brief_id, kind, url, media_type, name").in("brief_id", ids).order("created_at")
    : { data: [] as FileRow[] };

  let projects: ProjectRow[] = [];
  if (ids.length) {
    const query = await service
      .from("service_projects")
      .select("id, legacy_brief_id, status, current_version, package_amount_cents, quote_note, delivery_url, delivery_og_image_url, delivery_note, client_decision, robot_state, robot_interval_minutes, robot_tested_at, robot_test_note, custom_domain, custom_domain_requested, custom_domain_status")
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
          .select("project_id, service_kind, status, monthly_amount_cents, first_month_amount_cents, next_charge_at, pix_automatico_status")
          .in("project_id", projectIds),
        service.from("service_payments").select("project_id, kind, status, amount_cents").in("project_id", projectIds),
      ])
    : [{ data: [] }, { data: [] }];

  // Etapa 3: calendário (redes), acessos autorizados e estado do robô.
  // Tolerante à migration 039 pendente: sem as tabelas, o card segue igual.
  let calendar: CalendarRow[] = [];
  let accesses: AccessRow[] = [];
  if (projectIds.length) {
    const [cal, acc] = await Promise.all([
      service.from("service_calendar_items").select("id, project_id, scheduled_for, item_type, channel, title, status").in("project_id", projectIds).order("scheduled_for"),
      service.from("service_access_records").select("id, project_id, provider, account_label, access_role, status").in("project_id", projectIds).order("created_at"),
    ]);
    if (!cal.error) calendar = (cal.data ?? []) as CalendarRow[];
    if (!acc.error) accesses = (acc.data ?? []) as AccessRow[];
  }
  // Mensal resolvido: gestão = 20% do investimento do briefing atual;
  // robô/curso = preço configurado no painel (vazio = valor a definir).
  const precosConfigurados = kind === "robo" || kind === "curso" ? await getPrecosConfigurados() : null;
  const investimentoPorProjeto = new Map<string, number | null>();
  if (kind === "gestao-anuncios" && projectIds.length) {
    const { data: versions } = await service
      .from("briefing_versions")
      .select("project_id, version, data")
      .in("project_id", projectIds)
      .order("version", { ascending: false });
    for (const v of versions ?? []) {
      if (!investimentoPorProjeto.has(v.project_id)) {
        investimentoPorProjeto.set(v.project_id, investimentoDoBriefing(v.data as Record<string, unknown>));
      }
    }
  }
  const optsDe = (projectId: string | undefined): MensalOpts => {
    if (kind === "gestao-anuncios") return { investimentoCents: projectId ? investimentoPorProjeto.get(projectId) ?? null : null };
    if (kind === "robo" || kind === "curso") return { configuradoCents: precosConfigurados?.[kind] ?? null };
    return {};
  };

  // Aplicativo do site + preços configuráveis (Etapa 5), só na aba de sites.
  const [appsDoCliente, precosApp] = kind === "site"
    ? await Promise.all([listMyApps(profile.id), getPrecosApp()])
    : [[], { mensalCents: null, playStoreTaxaCents: null }];
  const appDoProjeto = new Map(
    (appsDoCliente as Awaited<ReturnType<typeof listMyApps>>)
      .filter((a) => a.app.project_id)
      .map((a) => [a.app.project_id as string, a])
  );

  const projectOf = (briefId: string) => projects.find((p) => p.legacy_brief_id === briefId);
  const byBrief = (id: string, k: string) => ((files ?? []) as FileRow[]).filter((f) => f.brief_id === id && f.kind === k);
  const t = TITLE[kind];
  const mensal = mensalCentsDe(kind, optsDe(undefined));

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
        const subscription = (subscriptions ?? []).find((s) => s.project_id === project?.id && s.service_kind === kind);
        const projectPayments = (payments ?? []).filter((p) => p.project_id === project?.id);
        const mensalProjeto = mensalCentsDe(kind, optsDe(project?.id)) ?? subscription?.monthly_amount_cents ?? null;
        const valor = project ? valorParaComecar(kind, project.package_amount_cents, optsDe(project.id)) : null;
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
                      {mensalProjeto !== null && <> · depois {formatarReais(mensalProjeto)}/mês no Pix Automático</>}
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
            {project && (kind === "robo" || kind === "curso") && !valor && (
              <p className="rounded-2xl border border-ciano/40 bg-navy-deep p-4 text-sm text-white">
                <strong className="text-ciano">Valor a definir</strong> — seu briefing já está registrado e nada é
                cobrado por enquanto. Quando a Vecorion definir o valor, ele aparece aqui com 90% OFF no primeiro mês.
              </p>
            )}
            {project && kind === "gestao-anuncios" && mensalProjeto !== null && (
              <p className="text-xs leading-relaxed text-ink-soft">
                Taxa de gestão: {formatarReais(mensalProjeto)}/mês (20% do investimento informado no briefing).
                O investimento em mídia é separado e pago por você, na sua conta de anúncio.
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
                {" "}· <Link href="/conta/assinaturas" className="font-semibold text-navy underline">Minhas assinaturas</Link>
              </p>
            )}

            <p className="line-clamp-4 whitespace-pre-line text-sm text-ink">{b.description}</p>
            {project && (
              <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <Link href={`/conta/projetos/${project.id}`} className="font-semibold text-navy hover:underline">
                  Ver briefing e versões (versão {project.current_version})
                </Link>
                {(kind === "redes-sociais" || kind === "gestao-anuncios") && (
                  <Link href={`/conta/projetos/${project.id}?editar=1`} className="font-semibold text-navy hover:underline">
                    Enviar briefing mensal de temas
                  </Link>
                )}
              </p>
            )}

            {/* Calendário de publicação (redes sociais) */}
            {kind === "redes-sociais" && project && (
              <div className="rounded-2xl bg-paper p-4">
                <p className="text-sm font-semibold text-ink">Calendário do que será publicado</p>
                {calendar.filter((c) => c.project_id === project.id).length === 0 ? (
                  <p className="mt-1 text-sm text-ink-soft">
                    O calendário do mês (30 Stories, 16 posts e 12 Reels/Shorts) aparece aqui depois da análise do
                    briefing mensal.
                  </p>
                ) : (
                  <ul className="mt-2 flex flex-col gap-1.5 text-sm text-ink">
                    {calendar.filter((c) => c.project_id === project.id).map((c) => (
                      <li key={c.id} className="flex flex-wrap items-center gap-x-2">
                        <span className="font-medium">{new Date(`${c.scheduled_for}T12:00:00Z`).toLocaleDateString("pt-BR")}</span>
                        <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-semibold">{CALENDARIO_TIPO_LABEL[c.item_type] ?? c.item_type}</span>
                        <span>{c.title}{c.channel ? ` · ${c.channel}` : ""}</span>
                        <span className="text-xs text-ink-soft">{CALENDARIO_STATUS_LABEL[c.status] ?? c.status}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Acessos autorizados (sem senha) */}
            {(kind === "redes-sociais" || kind === "gestao-anuncios" || kind === "robo") && project && (
              <div className="rounded-2xl bg-paper p-4">
                <p className="text-sm font-semibold text-ink">Acessos autorizados</p>
                {accesses.filter((a) => a.project_id === project.id).length === 0 ? (
                  <p className="mt-1 text-sm text-ink-soft">
                    Nenhum acesso registrado ainda. A Vecorion trabalha com acesso de gerente/editor/gestor
                    autorizado por você nas ferramentas oficiais — sua senha nunca é pedida nem guardada.
                  </p>
                ) : (
                  <ul className="mt-2 flex flex-col gap-1.5 text-sm text-ink">
                    {accesses.filter((a) => a.project_id === project.id).map((a) => (
                      <li key={a.id}>
                        {ACESSO_PROVEDOR_LABEL[a.provider] ?? a.provider} · {a.account_label}
                        {a.access_role ? ` · ${a.access_role}` : ""} ·{" "}
                        <span className="font-medium">{ACESSO_STATUS_LABEL[a.status] ?? a.status}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Estado honesto do robô */}
            {kind === "robo" && project && (
              <div className="rounded-2xl bg-paper p-4 text-sm text-ink">
                <p>
                  Estado do robô:{" "}
                  <strong>{ROBO_ESTADO_LABEL[project.robot_state ?? "nao_configurado"] ?? project.robot_state}</strong>
                  {project.robot_interval_minutes
                    ? ` · intervalo mínimo por pessoa: ${project.robot_interval_minutes} min (anti-spam)`
                    : ""}
                </p>
                {project.robot_state === "testado" && project.robot_tested_at ? (
                  <p className="mt-1 text-ink-soft">
                    Teste real registrado em{" "}
                    {new Date(project.robot_tested_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}
                    {project.robot_test_note ? ` — ${project.robot_test_note}` : ""}.
                  </p>
                ) : (
                  <p className="mt-1 text-ink-soft">
                    O robô só é considerado funcionando depois de conectado e de um teste real registrado aqui.
                  </p>
                )}
              </div>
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

            {/* Transformar o site em aplicativo + domínio próprio (Etapa 5) */}
            {kind === "site" && project && (released || b.site_slug || project.delivery_url) && (
              <TransformarEmApp
                projectId={project.id}
                nome={b.business || "Meu site"}
                tipo="site"
                mensalCents={precosApp.mensalCents}
                playStoreTaxaCents={precosApp.playStoreTaxaCents}
                app={resumoDoApp(appDoProjeto.get(project.id) ?? null)}
                dominio={{
                  atual: project.custom_domain ?? null,
                  solicitado: project.custom_domain_requested ?? null,
                  status: project.custom_domain_status ?? (project.custom_domain ? "ativo" : null),
                }}
              />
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
