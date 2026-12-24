import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/ui/Container";
import PartnerSetupForm from "@/components/parceiro/PartnerSetupForm";
import ExtratoComissao, { type ExtratoLancamento } from "@/components/parceiro/ExtratoComissao";
import { AcessoAgenciaForm, CalendarioAgenciaForm } from "@/components/parceiro/CarteiraServicoForms";
import ConvidarClienteForm from "@/components/ConvidarClienteForm";
import { getActivePartner } from "@/lib/partners/access";
import {
  getPercentualComissaoAgencia,
  rotuloServico,
  sincronizarComissaoAgencia,
} from "@/lib/partners/carteira";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { formatCurrency, formatDate } from "@/lib/format";
import { diasAtrasIso } from "@/lib/analytics/record";

export const metadata: Metadata = {
  title: "Área da agência",
  robots: { index: false, follow: false },
  manifest: "/pwa/sistema.webmanifest",
  appleWebApp: { capable: true, title: "Vecorion", statusBarStyle: "black-translucent" },
};
export const dynamic = "force-dynamic";

const STATUS_VINCULO: Record<string, { label: string; classe: string }> = {
  autorizado: { label: "Autorizado pelo cliente", classe: "bg-emerald-100 text-emerald-800" },
  aguardando_autorizacao: { label: "Aguardando autorização do cliente", classe: "bg-amber-100 text-amber-800" },
  revogado: { label: "Autorização revogada", classe: "bg-red-100 text-red-800" },
};

/**
 * Área da agência (Etapa 6): carteira de clientes distribuída manualmente
 * pela Vecorion. O cliente se registra sozinho, com a conta dele (a
 * agência pode ajudar, mas a conta continua do cliente) e autoriza o
 * acesso na conta dele. Só cliente autorizado abre lojas, serviços e
 * dados/Analytics aqui — e só os da carteira desta agência. Comissão
 * recorrente com percentual configurável no painel e extrato (pagamento
 * por fora, sem automático).
 */
export default async function ParceiroPage() {
  const partner = await getActivePartner();
  if (!partner) {
    return (
      <main id="conteudo-principal" className="py-16">
        <Container>
          <div className="dark-tech animate-fade-slide rounded-3xl p-8 text-white">
            <p className="font-mono-label text-xs uppercase text-ciano">Área da agência</p>
            <h1 className="mt-2 text-2xl font-semibold">Acesso só para agências ativas</h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/80">
              Esta área é só para agências cadastradas e ativas na Vecorion. Se você é uma agência
              parceira, entre com a conta cadastrada; se ainda não é, fale com a Vecorion.
            </p>
            <Link
              href="/login?next=/parceiro"
              className="mt-5 inline-flex items-center justify-center rounded-full bg-ciano px-5 py-2.5 text-sm font-semibold text-navy-deep transition hover:opacity-90"
            >
              Entrar
            </Link>
          </div>
        </Container>
      </main>
    );
  }

  const service = createSupabaseServiceClient();
  // Extrato sempre fresco ao abrir (idempotente; sem percentual, não calcula).
  await sincronizarComissaoAgencia(partner.id);
  const percentual = await getPercentualComissaoAgencia(partner.id);

  const [{ data: carteira }, { data: lojasLegado }, { data: lancamentosData }] = await Promise.all([
    service
      .from("partner_clients")
      .select("id, client_user_id, status, assigned_at, authorized_at")
      .eq("partner_id", partner.id)
      .order("assigned_at", { ascending: false }),
    // Lojas do modelo antigo vinculadas direto à agência (dona = agência).
    service
      .from("stores")
      .select("id, name, slug, status, owner_id")
      .eq("partner_id", partner.id)
      .eq("owner_id", partner.owner_user_id)
      .order("name"),
    service
      .from("partner_commission_entries")
      .select("id, client_user_id, source_kind, description, base_amount_cents, commission_percent, commission_cents, reference_at, status")
      .eq("partner_id", partner.id)
      .order("reference_at", { ascending: false })
      .limit(200),
  ]);

  const clientes = carteira ?? [];
  const autorizados = clientes.filter((c) => c.status === "autorizado");
  const autorizadosIds = autorizados.map((c) => c.client_user_id);
  const todosIds = [...new Set([...clientes.map((c) => c.client_user_id), ...(lancamentosData ?? []).map((l) => l.client_user_id)])];

  const nomeCliente = new Map<string, string>();
  if (todosIds.length) {
    const { data: perfis } = await service.from("profiles").select("id, full_name").in("id", todosIds);
    for (const p of perfis ?? []) nomeCliente.set(p.id, p.full_name?.trim() || "Cliente Vecorion");
  }

  // Dados só dos clientes autorizados da carteira.
  const desde = diasAtrasIso(30);
  const [lojasRes, projetosRes, assinaturasRes] = autorizadosIds.length
    ? await Promise.all([
        service
          .from("stores")
          .select("id, name, slug, status, owner_id")
          .in("owner_id", autorizadosIds)
          .eq("is_platform_owned", false)
          .order("name"),
        service
          .from("service_projects")
          .select("id, user_id, kind, title, status, delivery_url, updated_at")
          .in("user_id", autorizadosIds)
          .order("updated_at", { ascending: false })
          .limit(100),
        service
          .from("service_subscriptions")
          .select("id, user_id, service_kind, label, status, monthly_amount_cents, next_charge_at")
          .in("user_id", autorizadosIds)
          .order("created_at", { ascending: false }),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];
  const lojas = lojasRes.data ?? [];
  const projetos = projetosRes.data ?? [];
  const assinaturas = assinaturasRes.data ?? [];
  const lojaIds = lojas.map((l) => l.id);
  const projetoIds = projetos.map((p) => p.id);

  const [eventosRes, vendasRes, calendarioRes, acessosRes] = await Promise.all([
    lojaIds.length
      ? service
          .from("platform_events")
          .select("event_name, store_id")
          .in("store_id", lojaIds)
          .in("event_name", ["visita", "clique", "compra"])
          .gte("created_at", desde)
          .limit(5000)
      : Promise.resolve({ data: [] as { event_name: string; store_id: string | null }[] }),
    lojaIds.length
      ? service
          .from("orders")
          .select("store_id, total")
          .in("store_id", lojaIds)
          .in("status", ["pago", "em_separacao", "enviado", "entregue"])
          .gte("created_at", desde)
      : Promise.resolve({ data: [] as { store_id: string; total: number }[] }),
    projetoIds.length
      ? service
          .from("service_calendar_items")
          .select("id, project_id, scheduled_for, item_type, title, status")
          .in("project_id", projetoIds)
          .order("scheduled_for")
          .limit(100)
      : Promise.resolve({ data: [] as never[] }),
    projetoIds.length
      ? service
          .from("service_access_records")
          .select("id, project_id, provider, account_label, access_role, status")
          .in("project_id", projetoIds)
          .order("created_at", { ascending: false })
          .limit(100)
      : Promise.resolve({ data: [] as never[] }),
  ]);
  const eventos = eventosRes.data ?? [];
  const visitas = eventos.filter((e) => e.event_name === "visita").length;
  const cliques = eventos.filter((e) => e.event_name === "clique").length;
  const vendas = vendasRes.data ?? [];
  const receitaVendas = vendas.reduce((soma, v) => soma + Number(v.total || 0), 0);
  const calendario = (calendarioRes.data ?? []) as {
    id: string; project_id: string; scheduled_for: string; item_type: string; title: string; status: string;
  }[];
  const acessos = (acessosRes.data ?? []) as {
    id: string; project_id: string; provider: string; account_label: string; access_role: string | null; status: string;
  }[];

  const lancamentos: ExtratoLancamento[] = (lancamentosData ?? []).map((l) => ({
    ...l,
    commission_percent: Number(l.commission_percent),
    clientName: nomeCliente.get(l.client_user_id) ?? "Cliente Vecorion",
  }));

  return (
    <main id="conteudo-principal" className="py-10 sm:py-14">
      <Container>
        <div className="dark-tech animate-fade-slide rounded-3xl p-6 text-white sm:p-8">
          <p className="font-mono-label text-xs uppercase text-ciano">Agência parceira</p>
          <h1 className="mt-2 text-3xl font-semibold">{partner.name}</h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-white/80">
            Sua carteira de clientes na Vecorion. Cada cliente tem a conta dele — você pode ajudar
            no cadastro, mas a conta continua sendo do cliente. A Vecorion distribui os clientes
            para a sua agência e o cliente autoriza o seu acesso na conta dele; só então as lojas,
            os serviços e os dados dele aparecem aqui.
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-4">
            {[
              { rotulo: "Clientes na carteira", valor: String(clientes.length) },
              { rotulo: "Autorizados", valor: String(autorizados.length) },
              { rotulo: "Visitas às lojas (30 dias)", valor: String(visitas) },
              { rotulo: "Vendas pagas (30 dias)", valor: formatCurrency(receitaVendas) },
            ].map((item) => (
              <div key={item.rotulo} className="rounded-2xl border border-white/15 bg-white/5 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-white/60">{item.rotulo}</p>
                <p className="mt-1 text-xl font-semibold text-ciano">{item.valor}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-white/60">
            Cliques registrados nas lojas da carteira nos últimos 30 dias: {cliques}. Dados só dos
            clientes autorizados da sua carteira.
          </p>
        </div>

        <nav aria-label="Atalhos da agência" className="mt-6 grid gap-3 sm:grid-cols-3">
          {[{ href: "#carteira", label: "Carteira de clientes", dica: "Quem você cuida" }, { href: "#comissao", label: "Comissão e extrato", dica: "Quanto você ganhou" }, { href: "/conta", label: "Minha conta", dica: "Voltar para a conta" }].map((a) => (
            <a key={a.href} href={a.href} className="flex min-h-[64px] flex-col justify-center rounded-2xl border border-line bg-surface p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-navy/40">
              <span className="font-semibold text-ink">{a.label}</span>
              <span className="text-xs text-ink-soft">{a.dica}</span>
            </a>
          ))}
        </nav>
        <div className="mt-10"><ConvidarClienteForm /></div>
        <h2 id="carteira" className="mt-10 scroll-mt-6 text-xl font-semibold text-ink">Carteira de clientes</h2>
        {clientes.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed border-line bg-surface p-5 text-sm leading-relaxed text-ink-soft">
            Nenhum cliente na sua carteira ainda. Quando a Vecorion distribuir um cliente para a
            sua agência, ele aparece aqui — e o acesso às lojas e serviços dele abre depois que ele
            autorizar na conta dele.
          </p>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {clientes.map((c) => {
              const st = STATUS_VINCULO[c.status] ?? STATUS_VINCULO.aguardando_autorizacao;
              const lojasCliente = lojas.filter((l) => l.owner_id === c.client_user_id);
              const projetosCliente = projetos.filter((p) => p.user_id === c.client_user_id);
              const assinaturasCliente = assinaturas.filter((a) => a.user_id === c.client_user_id);
              return (
                <article key={c.id} className="card-tech animate-fade-slide rounded-2xl border border-line bg-surface p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="font-semibold text-ink">
                      {nomeCliente.get(c.client_user_id) ?? "Cliente Vecorion"}
                    </h3>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${st.classe}`}>{st.label}</span>
                  </div>
                  <p className="mt-1 text-xs text-ink-soft">
                    Na carteira desde {formatDate(c.assigned_at)}
                    {c.authorized_at ? ` · autorizado em ${formatDate(c.authorized_at)}` : ""}
                  </p>
                  {c.status !== "autorizado" ? (
                    <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                      {c.status === "revogado"
                        ? "O cliente revogou a autorização, então lojas, serviços e dados dele ficam fechados para a agência."
                        : "Peça para o cliente entrar na conta dele, em Minha agência, e autorizar o seu acesso. Até lá, nada dele é mostrado aqui."}
                    </p>
                  ) : (
                    <div className="mt-3 flex flex-col gap-3 text-sm">
                      {lojasCliente.length === 0 && projetosCliente.length === 0 && (
                        <p className="text-ink-soft">Este cliente ainda não tem loja nem serviço contratado.</p>
                      )}
                      {lojasCliente.map((l) => (
                        <div key={l.id} className="rounded-xl border border-line p-3">
                          <p className="font-medium text-ink">
                            {l.name} <span className="text-xs font-normal text-ink-soft">({l.status})</span>
                          </p>
                          <div className="mt-1 flex flex-wrap gap-3">
                            <a href={`/lojas/${l.slug}/admin`} className="font-semibold text-navy underline">
                              Painel da loja (produtos, banners, configuração)
                            </a>
                            <a href={`/lojas/${l.slug}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-navy underline">
                              Ver loja
                            </a>
                          </div>
                          <div className="mt-2">
                            <PartnerSetupForm storeId={l.id} />
                          </div>
                        </div>
                      ))}
                      {projetosCliente.map((p) => (
                        <div key={p.id} className="rounded-xl border border-line p-3">
                          <p className="font-medium text-ink">
                            {rotuloServico(p.kind)} — {p.title}{" "}
                            <span className="text-xs font-normal text-ink-soft">({p.status})</span>
                          </p>
                          {p.delivery_url && (
                            <a href={p.delivery_url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block font-semibold text-navy underline">
                              Abrir entrega
                            </a>
                          )}
                          {calendario.filter((i) => i.project_id === p.id).length > 0 && (
                            <ul className="mt-2 flex flex-col gap-1 text-xs text-ink-soft">
                              {calendario
                                .filter((i) => i.project_id === p.id)
                                .map((i) => (
                                  <li key={i.id}>
                                    {formatDate(i.scheduled_for)} · {i.item_type} · {i.title} ({i.status})
                                  </li>
                                ))}
                            </ul>
                          )}
                          {acessos.filter((a) => a.project_id === p.id).length > 0 && (
                            <ul className="mt-2 flex flex-col gap-1 text-xs text-ink-soft">
                              {acessos
                                .filter((a) => a.project_id === p.id)
                                .map((a) => (
                                  <li key={a.id}>
                                    Acesso {a.provider}: {a.account_label}
                                    {a.access_role ? ` (${a.access_role})` : ""} — {a.status}
                                  </li>
                                ))}
                            </ul>
                          )}
                          {(p.kind === "redes-sociais" || p.kind === "gestao-anuncios") && (
                            <div className="mt-3 flex flex-col gap-4">
                              {p.kind === "redes-sociais" && <CalendarioAgenciaForm projectId={p.id} />}
                              <AcessoAgenciaForm projectId={p.id} />
                            </div>
                          )}
                        </div>
                      ))}
                      {assinaturasCliente.length > 0 && (
                        <ul className="flex flex-col gap-1 text-xs text-ink-soft">
                          {assinaturasCliente.map((a) => (
                            <li key={a.id}>
                              Assinatura {a.label || rotuloServico(a.service_kind)}: {a.status} ·{" "}
                              {formatCurrency(a.monthly_amount_cents / 100)}/mês
                              {a.next_charge_at ? ` · próxima cobrança ${formatDate(a.next_charge_at)}` : ""}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {(lojasLegado ?? []).length > 0 && (
          <>
            <h2 className="mt-10 text-xl font-semibold text-ink">Lojas vinculadas (modelo antigo)</h2>
            <p className="mt-1 text-sm text-ink-soft">
              Lojas criadas antes da carteira de clientes, vinculadas direto à agência.
            </p>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {(lojasLegado ?? []).map((s) => (
                <article key={s.id} className="card-tech rounded-2xl border border-line bg-surface p-5">
                  <p className="font-semibold text-ink">{s.name}</p>
                  <p className="text-xs text-ink-soft">Situação: {s.status}</p>
                  <a href={`/lojas/${s.slug}/admin`} className="mt-2 inline-block text-sm font-semibold text-navy underline">
                    Abrir painel da loja
                  </a>
                  <div className="mt-3">
                    <PartnerSetupForm storeId={s.id} />
                  </div>
                </article>
              ))}
            </div>
          </>
        )}

        <h2 id="comissao" className="mt-10 scroll-mt-6 text-xl font-semibold text-ink">Comissão e extrato</h2>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink-soft">
          Comissão recorrente sobre as assinaturas e vendas dos clientes da sua carteira enquanto
          estiverem ativos, no percentual configurado pela Vecorion no painel. O pagamento é feito
          pela Vecorion por fora do sistema — aqui fica o extrato do que gerou, quanto, o período
          e o status.
        </p>
        <div className="mt-4">
          <ExtratoComissao lancamentos={lancamentos} percentual={percentual} />
        </div>
      </Container>
    </main>
  );
}
