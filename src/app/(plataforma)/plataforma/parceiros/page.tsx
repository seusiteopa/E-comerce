import type { Metadata } from "next";
import Container from "@/components/ui/Container";
import { requirePlatformPage } from "@/lib/platform";
import PartnersAdmin, {
  type AgenciaAdmin,
  type ClienteAdmin,
} from "@/components/plataforma/PartnersAdmin";
import type { ExtratoLancamento } from "@/components/parceiro/ExtratoComissao";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import {
  getPercentualGeralComissao,
  sincronizarComissaoAgencia,
} from "@/lib/partners/carteira";

export const metadata: Metadata = { title: "Agências", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Admin de agências (Etapa 6): todas as agências, carteiras e clientes sem
 * agência aguardando distribuição manual, percentual de comissão
 * configurável e extrato geral. Tolerante à migration 042 pendente.
 */
export default async function PlataformaParceirosPage() {
  await requirePlatformPage();
  const service = createSupabaseServiceClient();

  const partnersRes = await service
    .from("partners")
    .select("id, name, status, owner_user_id, commission_percent")
    .order("name");
  const partnersRaw = partnersRes.error
    ? ((await service.from("partners").select("id, name, status, owner_user_id").order("name")).data ?? []).map(
        (p) => ({ ...p, commission_percent: null as number | null }),
      )
    : (partnersRes.data ?? []);

  // Extrato fresco ao abrir (idempotente; sem percentual, não calcula).
  for (const p of partnersRaw) await sincronizarComissaoAgencia(p.id);
  const percentualGeral = await getPercentualGeralComissao();

  const [{ data: perfis }, { data: carteira }, { data: lojas }, { data: projetos }, { data: lancamentosData }, authList] =
    await Promise.all([
      service.from("profiles").select("id, full_name, role").eq("role", "cliente").order("full_name").limit(1000),
      service.from("partner_clients").select("partner_id, client_user_id, status"),
      service.from("stores").select("owner_id").eq("is_platform_owned", false),
      service.from("service_projects").select("user_id"),
      service
        .from("partner_commission_entries")
        .select("id, partner_id, client_user_id, source_kind, description, base_amount_cents, commission_percent, commission_cents, reference_at, status")
        .order("reference_at", { ascending: false })
        .limit(300),
      service.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    ]);

  const emailPorId = new Map((authList.data?.users ?? []).map((u) => [u.id, u.email ?? ""]));
  const nomePorId = new Map((perfis ?? []).map((p) => [p.id, p.full_name?.trim() || "Cliente Vecorion"]));
  const donoAgencia = new Set(partnersRaw.map((p) => p.owner_user_id));
  const vinculoPorCliente = new Map((carteira ?? []).map((c) => [c.client_user_id, c]));
  const lojasPorDono = new Map<string, number>();
  for (const l of lojas ?? []) {
    if (l.owner_id) lojasPorDono.set(l.owner_id, (lojasPorDono.get(l.owner_id) ?? 0) + 1);
  }
  const servicosPorCliente = new Map<string, number>();
  for (const p of projetos ?? []) {
    servicosPorCliente.set(p.user_id, (servicosPorCliente.get(p.user_id) ?? 0) + 1);
  }

  const clientes: ClienteAdmin[] = (perfis ?? [])
    .filter((p) => !donoAgencia.has(p.id))
    .map((p) => {
      const vinculo = vinculoPorCliente.get(p.id);
      const nLojas = lojasPorDono.get(p.id) ?? 0;
      const nServicos = servicosPorCliente.get(p.id) ?? 0;
      const partes = [
        nLojas ? `${nLojas} ${nLojas === 1 ? "loja" : "lojas"}` : null,
        nServicos ? `${nServicos} ${nServicos === 1 ? "serviço" : "serviços"}` : null,
      ].filter(Boolean);
      return {
        id: p.id,
        name: nomePorId.get(p.id) ?? "Cliente Vecorion",
        email: emailPorId.get(p.id) ?? "",
        resumo: partes.length ? partes.join(" · ") : "sem loja/serviço ainda",
        partnerId: vinculo?.partner_id ?? null,
        vinculoStatus: vinculo?.status ?? null,
      };
    })
    .sort(
      (a, b) =>
        (lojasPorDono.get(b.id) ?? 0) + (servicosPorCliente.get(b.id) ?? 0) -
          ((lojasPorDono.get(a.id) ?? 0) + (servicosPorCliente.get(a.id) ?? 0)) ||
        a.name.localeCompare(b.name),
    );

  const partners: AgenciaAdmin[] = partnersRaw.map((p) => ({
    id: p.id,
    name: p.name,
    status: p.status,
    commissionPercent:
      p.commission_percent === null || p.commission_percent === undefined
        ? null
        : Number(p.commission_percent),
  }));
  const nomeAgencia = new Map(partners.map((p) => [p.id, p.name]));
  const lancamentos: ExtratoLancamento[] = (lancamentosData ?? []).map((l) => ({
    ...l,
    commission_percent: Number(l.commission_percent),
    clientName: nomePorId.get(l.client_user_id) ?? "Cliente Vecorion",
    partnerName: nomeAgencia.get(l.partner_id) ?? "Agência",
  }));

  const semAgencia = clientes.filter((c) => !c.partnerId).length;

  return (
    <section className="py-10">
      <Container>
        <div className="dark-tech animate-fade-slide rounded-3xl p-6 text-white sm:p-8">
          <p className="font-mono-label text-xs uppercase text-ciano">Plataforma</p>
          <h1 className="mt-2 text-3xl font-semibold">Agências e carteiras</h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-white/80">
            O cliente se registra sozinho, com a conta dele; você distribui manualmente cada
            cliente para uma agência e ele autoriza o acesso na conta dele. Comissão recorrente com
            percentual configurável aqui — vazio é &ldquo;a definir&rdquo;, sem cálculo — e extrato
            para pagar por fora.
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {[
              { rotulo: "Agências", valor: String(partners.length) },
              { rotulo: "Clientes em carteira", valor: String(clientes.length - semAgencia) },
              { rotulo: "Aguardando distribuição", valor: String(semAgencia) },
            ].map((item) => (
              <div key={item.rotulo} className="rounded-2xl border border-white/15 bg-white/5 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-white/60">{item.rotulo}</p>
                <p className="mt-1 text-xl font-semibold text-ciano">{item.valor}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-8">
          <PartnersAdmin
            partners={partners}
            clientes={clientes}
            percentualGeral={percentualGeral}
            lancamentos={lancamentos}
          />
        </div>
      </Container>
    </section>
  );
}
