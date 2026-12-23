import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAuthenticatedProfile } from "@/lib/auth";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import PagamentoServico from "@/components/conta/PagamentoServico";
import { PROJECT_LABEL, type ProjectKind } from "@/lib/projetos/formularios";
import { mensalCentsDe, valorParaComecar } from "@/lib/billing/contratacao";
import { mensalOptsDoProjeto } from "@/lib/billing/precos-servicos";

export const metadata: Metadata = { title: "Pagamento da contratação", robots: { index: false, follow: false } };

const VOLTA: Record<ProjectKind, string> = {
  loja: "/conta/lojas",
  site: "/conta/sites",
  imagens: "/conta/imagens",
  videos: "/conta/videos",
  "redes-sociais": "/conta/redes-sociais",
  "gestao-anuncios": "/conta/anuncios",
  robo: "/conta/robo",
  curso: "/conta/cursos",
};

export default async function PagamentoProjetoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ novo?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const profile = await requireAuthenticatedProfile();
  const service = createSupabaseServiceClient();
  const { data: project } = await service
    .from("service_projects")
    .select("id, user_id, kind, title, package_amount_cents")
    .eq("id", id)
    .maybeSingle();
  if (!project || project.user_id !== profile.id) notFound();
  const kind = project.kind as ProjectKind;
  const opts = await mensalOptsDoProjeto(kind, id);
  const mensal = mensalCentsDe(kind, opts);
  const valor = valorParaComecar(kind, project.package_amount_cents, opts);

  const { data: paid } = valor
    ? await service
        .from("service_payments")
        .select("id")
        .eq("project_id", id)
        .eq("kind", valor.tipo)
        .eq("status", "pago")
        .maybeSingle()
    : { data: null };

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div>
        <Link href={VOLTA[kind]} className="text-sm font-semibold text-navy hover:underline">← {PROJECT_LABEL[kind]}</Link>
        <h2 className="mt-3 text-2xl font-semibold text-ink">
          {valor && mensal !== null ? "Pague o 1º mês com 90% OFF" : mensal === null && (kind === "robo" || kind === "curso") ? "Valor a definir" : "Pagamento do pacote"}
        </h2>
        <p className="mt-1 text-sm text-ink-soft">
          {project.title} · {PROJECT_LABEL[kind]}
          {sp.novo ? " · briefing enviado com sucesso" : ""}
        </p>
      </div>
      <PagamentoServico
        projectId={project.id}
        kind={kind}
        amountCents={valor?.amountCents ?? null}
        mensalCents={mensal}
        jaPago={Boolean(paid)}
        voltaHref={VOLTA[kind]}
      />
      <p className="text-xs text-ink-soft">
        O briefing já está salvo na sua conta. Depois do pagamento, a Vecorion faz a análise e a produção, e a
        entrega aparece no card do pedido.
      </p>
    </div>
  );
}
