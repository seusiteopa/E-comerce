import VendasPorTipo from "@/components/plataforma/VendasPorTipo";
import ResumoPlataforma from "@/components/plataforma/ResumoPlataforma";
import { redirect } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import Container from "@/components/ui/Container";
import PlatformStoreActions from "@/components/admin/PlatformStoreActions";
import { requirePlatformAdmin } from "@/lib/platform";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { storeOrigin } from "@/lib/store/urls";
import { formatDate } from "@/lib/format";
import { paymentConnectionState } from "@/lib/integrations/mercadopago/connection-status";

export const metadata: Metadata = { title: "Painel da plataforma — Vecorion", robots: { index: false, follow: false } };

const subscriptionLabel: Record<string, string> = {
  sem_assinatura: "—",
  pendente: "Sem assinatura por cartão",
  em_teste: "Período inicial (legado)",
  ativa: "Ativa",
  pausada: "Pausada (MP)",
  cancelada: "Cancelada",
};

export default async function PlataformaPage() {
  try {
    await requirePlatformAdmin();
  } catch (err) {
    // Sinal interno do Next (renderização dinâmica) não é recusa de acesso: repassa.
    if (err && typeof err === "object" && "digest" in err && String((err as { digest?: unknown }).digest).includes("DYNAMIC")) throw err;
    console.error("[plataforma] acesso negado:", err instanceof Error ? err.message : err);
    redirect("/");
  }

  const service = createSupabaseServiceClient();
  const [{ data: stores }, { data: billings }, { data: connections }, { data: orders }, { data: openInvoices }] = await Promise.all([
    service.from("stores").select("id, slug, name, status, custom_domain, is_platform_owned, created_at").order("created_at", { ascending: true }),
    service.from("store_billing").select("*"),
    service.from("store_payment_connections").select("store_id, status, access_token_encrypted"),
    service.from("orders").select("store_id").eq("status", "pago"),
    service.from("billing_invoices").select("store_id, due_date").eq("status", "aberta"),
  ]);
  const today = new Date().toISOString().slice(0, 10);
  // Loja atrasada = tem cobrança aberta vencida. É a mesma conta da tela de Cobranças.
  const lateStores = new Set((openInvoices ?? []).filter((i) => i.due_date < today).map((i) => i.store_id));

  const billingByStore = new Map((billings ?? []).map((b) => [b.store_id, b]));
  const connectionByStore = new Map((connections ?? []).map((c) => [c.store_id, c]));
  const paidOrders = new Map<string, number>();
  (orders ?? []).forEach((o) => paidOrders.set(o.store_id, (paidOrders.get(o.store_id) ?? 0) + 1));

  const rows = await Promise.all(
    (stores ?? []).map(async (s) => ({ ...s, url: await storeOrigin(s), billing: billingByStore.get(s.id) }))
  );

  const late = rows.filter((r) => lateStores.has(r.id)).length;
  const paused = rows.filter((r) => r.status === "pausada").length;

  return (
    <Container className="py-10">
      <h1 className="text-2xl font-semibold text-ink">Painel da plataforma</h1>
      <div className="mt-6"><ResumoPlataforma /></div>
      <VendasPorTipo />
      <a href="/plataforma/cobrancas" className="mt-2 inline-block text-sm font-semibold text-navy hover:underline">Cobranças das lojas →</a>
      <div className="mt-2 flex flex-wrap gap-4">
        <a href="/plataforma/clientes" className="text-sm font-semibold text-navy hover:underline">Clientes e lojas →</a>
        <a href="/plataforma/pedidos" className="text-sm font-semibold text-navy hover:underline">Pedidos das lojas →</a>
        <a href="/plataforma/parceiros" className="text-sm font-semibold text-navy hover:underline">Agências →</a>
        <Link href="/plataforma/briefings" className="text-sm font-semibold text-navy hover:underline">Pedidos de serviço →</Link>
        <a href="/plataforma/sites" className="text-sm font-semibold text-navy hover:underline">Sites dos clientes →</a>
        <a href="/plataforma/imagem-compartilhamento" className="text-sm font-semibold text-navy hover:underline">Imagens da página inicial →</a>
      </div>
      <p className="mt-1 text-sm text-ink-soft">
        {rows.length} {rows.length === 1 ? "loja" : "lojas"} · {late} com cobrança vencida · {paused} {paused === 1 ? "pausada" : "pausadas"}. Atraso não pausa a loja sozinho: você decide aqui.
      </p>

      <div className="mt-6 overflow-x-auto rounded-2xl border border-line bg-surface">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="border-b border-line text-xs uppercase tracking-wide text-ink-soft">
            <tr>
              <th className="p-4">Loja</th>
              <th className="p-4">Plano</th>
              <th className="p-4">Mensalidade</th>
              <th className="p-4">Situação</th>
              <th className="p-4">Próxima cobrança</th>
              <th className="p-4">Mercado Pago</th>
              <th className="p-4">Vendas pagas</th>
              <th className="p-4">Ações</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const b = r.billing;
              return (
                <tr key={r.id} className="border-b border-line last:border-0 align-top">
                  <td className="p-4">
                    <Link href={`/plataforma/lojas/${r.slug}`} className="font-semibold text-navy hover:underline">{r.name}</Link>
                    <p className="text-xs text-ink-soft">{r.slug}{r.is_platform_owned ? " · plataforma" : ""}</p>
                    <p className="text-xs text-ink-soft">{r.status === "pausada" ? "PAUSADA" : "Ativa"} · criada em {formatDate(r.created_at)}</p>
                  </td>
                  <td className="p-4">
                    {b?.plan === "mensalidade"
                      ? `Mensalidade R$ ${((b.monthly_fee_cents ?? 0) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
                      : `Comissão ${((b?.commission_bps ?? 0) / 100).toLocaleString("pt-BR")}%`}
                  </td>
                  <td className="p-4">{b?.plan === "mensalidade" ? subscriptionLabel[b.subscription_status] ?? b.subscription_status : "—"}</td>
                  <td className={`p-4 font-medium ${lateStores.has(r.id) ? "text-status-danger" : "text-ink"}`}>
                    {lateStores.has(r.id) ? "Atrasada" : "Em dia"}
                  </td>
                  <td className="p-4">{b?.plan === "mensalidade" && b.next_due_at ? formatDate(b.next_due_at) : "—"}</td>
                  <td className="p-4">
                    {paymentConnectionState({
                      isPlatformOwned: r.is_platform_owned,
                      platformTokenConfigured: Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN),
                      connectionStatus: connectionByStore.get(r.id)?.status,
                      hasStoredToken: Boolean(connectionByStore.get(r.id)?.access_token_encrypted),
                    }).label}
                  </td>
                  <td className="p-4">{paidOrders.get(r.id) ?? 0}</td>
                  <td className="p-4">
                    <PlatformStoreActions
                      storeId={r.id}
                      status={r.status as "ativa" | "pausada"}
                      billingStatus={(b?.billing_status ?? "em_dia") as "em_dia" | "atrasada"}
                      isPlatformOwned={r.is_platform_owned}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Container>
  );
}
