import type { Metadata } from "next";
import Link from "next/link";
import { requireAuthenticatedProfile } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { formatarReais } from "@/data/servicos";
import { ASSINATURA_STATUS_LABEL, PIX_AUTOMATICO_LABEL } from "@/lib/billing/contratacao";
import {
  SERVICO_ASSINATURA_LABEL, diasParaFimDoPrimeiroMes, podePagar, proximaCobranca, statusAssinatura,
} from "@/lib/billing/assinaturas";
import { listMySubscriptions } from "@/lib/billing/assinaturas-service";
import { getReguaSettings } from "@/lib/billing/regua-service";
import PagarAssinatura from "@/components/conta/PagarAssinatura";

export const metadata: Metadata = { title: "Minhas assinaturas", robots: { index: false, follow: false } };

function brDate(iso: string | null): string {
  return iso ? new Date(`${iso}T12:00:00Z`).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "a definir";
}

const STATUS_STYLE: Record<string, string> = {
  aguardando_pagamento: "bg-status-warning-bg text-status-warning",
  primeiro_mes: "bg-ciano/20 text-navy",
  ativa: "bg-status-success-bg text-status-success",
  atrasada: "bg-status-danger-bg text-status-danger",
  suspensa: "bg-status-danger-bg text-status-danger",
  cancelada: "bg-paper text-ink-soft",
};

/**
 * Aba "Minhas assinaturas" (Etapa 4): cada assinatura separada (loja 1, 2,
 * 3; site 1, 2, 3; redes; anúncios; robô; curso; app quando existir),
 * com valor normal, 1º mês, status, próxima cobrança, Pix Automático e
 * pagar/reativar quando atrasada.
 */
export default async function MinhasAssinaturasPage() {
  const profile = await requireAuthenticatedProfile();
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [assinaturas, regua] = await Promise.all([
    listMySubscriptions(profile.id, user?.email ?? null),
    getReguaSettings(),
  ]);
  const today = new Date().toISOString().slice(0, 10);

  const service = createSupabaseServiceClient();
  const storeIds = assinaturas.map((a) => a.store_id).filter(Boolean) as string[];
  const { data: stores } = storeIds.length
    ? await service.from("stores").select("id, slug, name").in("id", storeIds)
    : { data: [] };
  const storeById = new Map((stores ?? []).map((s) => [s.id, s]));
  const subIds = assinaturas.map((a) => a.id);
  const { data: payments } = subIds.length
    ? await service
        .from("service_payments")
        .select("id, subscription_id, kind, status, amount_cents, paid_at, created_at")
        .in("subscription_id", subIds)
        .order("created_at", { ascending: false })
        .limit(60)
    : { data: [] };

  // Numeração por tipo: Loja virtual 1, 2, 3; Site 1, 2, 3...
  const contagem = new Map<string, number>();
  const numeroDe = new Map<string, number>();
  for (const a of assinaturas) {
    const n = (contagem.get(a.service_kind) ?? 0) + 1;
    contagem.set(a.service_kind, n);
    numeroDe.set(a.id, n);
  }

  const totalMensal = assinaturas
    .filter((a) => statusAssinatura(a, today, { suspendAfterDays: regua.suspend_after_days }) !== "cancelada")
    .reduce((sum, a) => sum + a.monthly_amount_cents, 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="dark-tech overflow-hidden rounded-3xl p-6 text-white sm:p-8">
        <p className="font-mono-label text-xs uppercase text-ciano">Minhas assinaturas</p>
        <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">Cada serviço, sua assinatura</h1>
        <p className="mt-2 max-w-xl text-sm text-white/80">
          Loja, site, redes sociais, anúncios, robô, curso e aplicativo de cada loja/site separados, com 90% OFF no primeiro mês de cada uma.
          {assinaturas.length > 0 && <> Total mensal (valor normal): <strong className="text-ciano">{formatarReais(totalMensal)}/mês</strong>.</>}
        </p>
      </div>

      {assinaturas.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line p-8 text-center">
          <p className="text-sm text-ink-soft">Você ainda não tem nenhuma assinatura.</p>
          <Link href="/servicos" className="mt-3 inline-block rounded-full bg-navy px-5 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:opacity-90">
            Conhecer os serviços
          </Link>
        </div>
      )}

      {assinaturas.map((a) => {
        const exibido = statusAssinatura(a, today, { suspendAfterDays: regua.suspend_after_days });
        const cobranca = proximaCobranca(a);
        const diasFimPrimeiroMes = diasParaFimDoPrimeiroMes(a, today);
        const store = a.store_id ? storeById.get(a.store_id) : undefined;
        const historico = (payments ?? []).filter((p) => p.subscription_id === a.id);
        const titulo = `${SERVICO_ASSINATURA_LABEL[a.service_kind] ?? a.service_kind}${(contagem.get(a.service_kind) ?? 0) > 1 ? ` ${numeroDe.get(a.id)}` : ""}`;
        return (
          <article key={a.id} className="card-tech animate-fade-slide flex flex-col gap-4 rounded-3xl border border-line bg-surface p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-ink">{a.label || titulo}</h2>
                <p className="text-xs text-ink-soft">
                  {titulo}
                  {store && <> · <Link href={`/lojas/${store.slug}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-navy underline">/lojas/{store.slug}</Link></>}
                  {a.origin === "legado" && " · loja já existente, assinatura unificada sem cobrança retroativa"}
                </p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLE[exibido] ?? "bg-paper text-ink-soft"}`}>
                {ASSINATURA_STATUS_LABEL[exibido] ?? exibido}
              </span>
            </div>

            {diasFimPrimeiroMes !== null && diasFimPrimeiroMes <= 7 && diasFimPrimeiroMes >= 0 && (
              <p role="status" className="rounded-2xl border border-ciano/40 bg-navy-deep p-4 text-sm text-white">
                <strong className="text-ciano">Seu 1º mês com 90% OFF termina em {brDate(a.next_charge_at)}</strong>
                {diasFimPrimeiroMes === 0 ? " (hoje)" : ` (em ${diasFimPrimeiroMes} dia${diasFimPrimeiroMes > 1 ? "s" : ""})`}.
                A partir daí a assinatura fica em {formatarReais(a.monthly_amount_cents)}/mês.
              </p>
            )}
            {(exibido === "atrasada" || exibido === "suspensa") && (
              <p role="alert" className="rounded-2xl bg-status-danger-bg p-4 text-sm text-status-danger">
                {exibido === "suspensa"
                  ? "Assinatura suspensa por atraso. Pague a mensalidade para reativar."
                  : `Mensalidade vencida em ${brDate(a.next_charge_at)}. Pague para evitar a suspensão.`}
              </p>
            )}

            <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl bg-paper p-3">
                <dt className="text-xs text-ink-soft">Valor normal</dt>
                <dd className="mt-0.5 font-semibold text-ink">{formatarReais(a.monthly_amount_cents)}/mês</dd>
              </div>
              <div className="rounded-2xl bg-paper p-3">
                <dt className="text-xs text-ink-soft">1º mês (90% OFF)</dt>
                <dd className="mt-0.5 font-semibold text-ink">
                  {a.origin === "legado" && !a.first_month_paid_at ? "Não se aplica (loja antiga)" : formatarReais(a.first_month_amount_cents)}
                </dd>
              </div>
              <div className="rounded-2xl bg-paper p-3">
                <dt className="text-xs text-ink-soft">Próxima cobrança</dt>
                <dd className="mt-0.5 font-semibold text-ink">
                  {exibido === "cancelada" ? "—" : `${formatarReais(cobranca.amountCents)} · ${brDate(a.next_charge_at)}`}
                </dd>
              </div>
              <div className="rounded-2xl bg-paper p-3">
                <dt className="text-xs text-ink-soft">Pix Automático</dt>
                <dd className="mt-0.5 font-semibold text-ink">
                  {PIX_AUTOMATICO_LABEL[a.pix_automatico_status] ?? a.pix_automatico_status}
                </dd>
              </div>
            </dl>

            {podePagar(exibido) && (
              <PagarAssinatura
                subscriptionId={a.id}
                amountCents={cobranca.amountCents}
                mensalCents={a.monthly_amount_cents}
                primeiroMes={cobranca.tipo === "primeiro_mes"}
                jaAutorizou={Boolean(a.consent_at)}
                rotulo={exibido === "aguardando_pagamento" ? "Pagar o 1º mês com 90% OFF" : "Pagar e reativar"}
              />
            )}

            {historico.length > 0 && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Pagamentos</p>
                <ul className="mt-2 flex flex-col gap-1 text-sm text-ink">
                  {historico.slice(0, 6).map((p) => (
                    <li key={p.id} className="flex flex-wrap justify-between gap-2">
                      <span>{p.kind === "primeiro_mes" ? "1º mês (90% OFF)" : "Mensalidade"} · {new Date(p.created_at).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</span>
                      <span className="font-medium">
                        {formatarReais(p.amount_cents)} · {p.status === "pago" ? "Pago" : p.status === "pendente" ? "Aguardando" : p.status}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </article>
        );
      })}

      <p className="text-xs leading-relaxed text-ink-soft">
        Avisos de vencimento, atraso, suspensão e reativação chegam por e-mail e WhatsApp quando a régua de
        cobrança está ligada pela Vecorion. Enquanto a ativação do Pix Automático no provedor não é concluída, a
        mensalidade pode ser paga por aqui, no Pix, sem perder o serviço.
      </p>
    </div>
  );
}
