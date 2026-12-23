import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAuthenticatedProfile } from "@/lib/auth";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import ProjectBriefForm from "@/components/conta/ProjectBriefForm";
import { FORMULARIOS, PROJECT_LABEL, type BriefingData, type ProjectKind } from "@/lib/projetos/formularios";

export const metadata: Metadata = { title: "Briefing do projeto", robots: { index: false, follow: false } };

const ETAPA: Record<string, string> = {
  briefing: "Em análise",
  producao: "Em produção",
  aprovacao: "Pronto para conferir",
  publicado: "Pronto / publicado",
  encerrado: "Encerrado",
};

const VOLTA: Record<ProjectKind, string> = {
  loja: "/conta/lojas", site: "/conta/sites", imagens: "/conta/imagens", videos: "/conta/videos",
  "redes-sociais": "/conta/redes-sociais", "gestao-anuncios": "/conta/anuncios", robo: "/conta/robo", curso: "/conta/cursos",
};

export default async function ProjetoPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ editar?: string; novo?: string; versao?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const profile = await requireAuthenticatedProfile();
  const service = createSupabaseServiceClient();
  const { data: project } = await service
    .from("service_projects")
    .select("id, user_id, kind, title, status, current_version, production_version, created_at")
    .eq("id", id)
    .maybeSingle();
  // Cada cliente só vê os próprios projetos.
  if (!project || project.user_id !== profile.id) notFound();
  const kind = project.kind as ProjectKind;

  const [{ data: versions }, { data: files }] = await Promise.all([
    service.from("briefing_versions").select("version, data, summary, created_at").eq("project_id", id).order("version", { ascending: false }),
    service.from("brief_files").select("id, url, media_type, name, tag, kind, briefing_version").eq("project_id", id).order("created_at"),
  ]);
  const current = (versions ?? []).find((v) => v.version === project.current_version);
  const data = (current?.data ?? {}) as BriefingData;
  const editing = sp.editar === "1" && project.status !== "encerrado";

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href={VOLTA[kind]} className="text-sm font-semibold text-navy hover:underline">← {PROJECT_LABEL[kind]}</Link>
        <h2 className="mt-3 text-2xl font-semibold text-ink">{project.title}</h2>
        <p className="mt-1 text-sm text-ink-soft">
          {PROJECT_LABEL[kind]} · {ETAPA[project.status] ?? project.status} · briefing na versão {project.current_version}
          {project.production_version ? ` · produção iniciada com a versão ${project.production_version}` : ""}
        </p>
      </div>

      {sp.novo && <p role="status" className="rounded-xl border border-status-success/40 bg-status-success-bg p-4 text-sm text-ink">Pedido enviado! Este é o briefing do seu projeto: ele fica salvo e você pode atualizá-lo quando quiser.</p>}
      {project.status !== "encerrado" && (
        <p className="rounded-xl border border-ciano/40 bg-navy-deep p-4 text-sm text-white">
          Pagamento e entrega ficam no card do pedido.{" "}
          <Link href={`/conta/projetos/${id}/pagamento`} className="font-semibold text-ciano underline">
            Abrir pagamento da contratação
          </Link>
        </p>
      )}
      {sp.versao && <p role="status" className="rounded-xl border border-status-success/40 bg-status-success-bg p-4 text-sm text-ink">Briefing atualizado: agora na versão {sp.versao}. As versões anteriores continuam guardadas.</p>}

      {editing ? (
        <div>
          {(kind === "redes-sociais" || kind === "gestao-anuncios") && (
            <p className="mb-4 rounded-xl bg-paper p-4 text-sm text-ink-soft">
              <strong className="text-ink">Briefing mensal:</strong> atualize os temas
              {kind === "gestao-anuncios" ? " e o investimento do mês" : " do mês"} e salve — vira uma nova
              versão e a Vecorion trabalha com ela.
            </p>
          )}
          <p className="mb-4 text-sm text-ink-soft">Ao salvar, é criada uma nova versão. {project.production_version ? "O que já está em produção continua usando a versão em que começou." : ""}</p>
          <ProjectBriefForm kind={kind} mode="edit" projectId={project.id} initial={data} />
          <Link href={`/conta/projetos/${id}`} className="mt-4 inline-block text-sm font-semibold text-ink-soft hover:underline">Cancelar</Link>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-3">
            {project.status !== "encerrado" && <Link href={`/conta/projetos/${id}?editar=1`} className="rounded-full bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">Editar briefing</Link>}
          </div>
          {FORMULARIOS[kind].map((section) => {
            const filled = section.fields.filter((f) => {
              const v = data[f.name];
              return Array.isArray(v) ? v.length > 0 : Boolean(v);
            });
            if (filled.length === 0) return null;
            return (
              <section key={section.title} className="rounded-2xl border border-line bg-surface p-5">
                <h3 className="text-sm font-semibold text-navy">{section.title}</h3>
                <dl className="mt-3 flex flex-col gap-3">
                  {filled.map((f) => (
                    <div key={f.name}>
                      <dt className="text-xs font-medium uppercase tracking-wide text-ink-soft">{f.label}</dt>
                      <dd className="mt-0.5 whitespace-pre-line text-sm text-ink">{Array.isArray(data[f.name]) ? (data[f.name] as string[]).join(", ") : String(data[f.name])}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            );
          })}

          {(files ?? []).filter((f) => f.kind === "referencia").length > 0 && (
            <section className="rounded-2xl border border-line bg-surface p-5">
              <h3 className="text-sm font-semibold text-navy">Arquivos enviados</h3>
              <ul className="mt-3 flex flex-col gap-1 text-sm">
                {(files ?? []).filter((f) => f.kind === "referencia").map((f) => (
                  <li key={f.id}>
                    <a href={f.url} target="_blank" rel="noopener noreferrer" className="text-navy underline">{f.name ?? "Arquivo"}</a>
                    <span className="text-ink-soft"> · {f.tag ?? "referência"} · versão {f.briefing_version ?? 1}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="rounded-2xl border border-line bg-surface p-5">
            <h3 className="text-sm font-semibold text-navy">Histórico de versões</h3>
            <ol className="mt-3 flex flex-col gap-3">
              {(versions ?? []).map((v) => (
                <li key={v.version} className="flex flex-col">
                  <span className="text-sm font-semibold text-ink">
                    Versão {v.version}{v.version === project.current_version ? " (atual)" : ""}
                    {project.production_version === v.version ? " · usada na produção" : ""}
                  </span>
                  <span className="text-xs text-ink-soft">{new Date(v.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}{v.summary ? ` · ${v.summary}` : ""}</span>
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
    </div>
  );
}
