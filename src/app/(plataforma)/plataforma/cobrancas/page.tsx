import type { Metadata } from "next";
import Container from "@/components/ui/Container";
import { requirePlatformPage } from "@/lib/platform";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { formatCurrency } from "@/lib/format";
import { isBlockedByOverdue } from "@/lib/billing/invoices";
import SendChargeForm from "@/components/plataforma/SendChargeForm";
import CancelChargeButton from "@/components/plataforma/CancelChargeButton";
import { invoiceTitle } from "@/lib/billing/avulsa";
import ReguaCobrancaForm from "@/components/plataforma/ReguaCobrancaForm";
import { getReguaSettings, getReguaSteps } from "@/lib/billing/regua-service";
import { SERVICO_ASSINATURA_LABEL, statusAssinatura, whatsappDigits } from "@/lib/billing/assinaturas";
import { ASSINATURA_STATUS_LABEL, PIX_AUTOMATICO_LABEL } from "@/lib/billing/contratacao";
import { formatarReais } from "@/data/servicos";

export const metadata: Metadata = { title: "Cobranças — Painel da plataforma", robots: { index: false, follow: false } };

const statusLabel: Record<string, string> = {
  aberta: "Aberta",
  paga: "Paga",
  cancelada: "Cancelada",
};

function brDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

export default async function PlataformaCobrancasPage() {
  await requirePlatformPage();
  const service = createSupabaseServiceClient();
  const today = new Date().toISOString().slice(0, 10);

  const [{ data: invoices }, { data: stores }] = await Promise.all([
    service
      .from("billing_invoices")
      .select("id, store_id, kind, description, due_date, period_start, amount_cents, status, paid_at")
      .order("due_date", { ascending: false })
      .limit(300),
    service.from("stores").select("id, name, slug, is_platform_owned"),
  ]);

  const storeById = new Map((stores ?? []).map((s) => [s.id, s]));

  // Etapa 4: assinaturas de todos os clientes + régua configurável + fila de avisos.
  const [reguaSettings, reguaSteps, assinaturasQ, avisosQ] = await Promise.all([
    getReguaSettings(),
    getReguaSteps(),
    service
      .from("service_subscriptions")
      .select("id, user_id, store_id, service_kind, status, monthly_amount_cents, first_month_amount_cents, next_charge_at, pix_automatico_status, label, origin")
      .order("next_charge_at", { ascending: true, nullsFirst: false })
      .limit(300),
    service
      .from("billing_notice_log")
      .select("id, subscription_id, user_id, step_key, channel, period_key, status, detail, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  const assinaturas = assinaturasQ.data ?? [];
  const avisos = avisosQ.data ?? [];
  const userIds = [...new Set([...assinaturas.map((a) => a.user_id), ...avisos.map((a) => a.user_id).filter(Boolean) as string[]])];
  const { data: perfis } = userIds.length
    ? await service.from("profiles").select("id, full_name, phone").in("id", userIds)
    : { data: [] };
  const perfilById = new Map((perfis ?? []).map((p) => [p.id, p]));
  const rows = invoices ?? [];

  const openTotal = rows.filter((i) => i.status === "aberta").reduce((sum, i) => sum + i.amount_cents, 0);
  const paidTotal = rows.filter((i) => i.status === "paga").reduce((sum, i) => sum + i.amount_cents, 0);

  // Lojas bloqueadas hoje: cobrança aberta com mais de 3 dias de atraso.
  const blockedStores = (stores ?? []).filter((s) => !s.is_platform_owned).filter((s) =>
    isBlockedByOverdue(rows.filter((i) => i.store_id === s.id).map((i) => ({ status: i.status, due_date: i.due_date })), today)
  );

  return (
    <Container className="py-8">
      <h1 className="text-xl font-semibold text-ink">Cobranças das lojas</h1>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs text-ink-soft">A receber (abertas)</p>
          <p className="mt-1 text-lg font-semibold text-ink">{formatCurrency(openTotal / 100)}</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs text-ink-soft">Recebido (pagas)</p>
          <p className="mt-1 text-lg font-semibold text-ink">{formatCurrency(paidTotal / 100)}</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs text-ink-soft">Lojas bloqueadas por atraso</p>
          <p className="mt-1 text-lg font-semibold text-ink">{blockedStores.length}</p>
        </div>
      </div>

      <div className="mt-8">
        <SendChargeForm stores={(stores ?? []).filter((st) => !st.is_platform_owned).map((st) => ({ id: st.id, name: st.name }))} />
      </div>

      <div className="mt-8 overflow-x-auto rounded-2xl border border-line bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="bg-paper text-xs uppercase text-ink-soft">
            <tr>
              <th className="px-4 py-3">Loja</th>
              <th className="px-4 py-3">Cobrança</th>
              <th className="px-4 py-3">Vencimento</th>
              <th className="px-4 py-3">Valor</th>
              <th className="px-4 py-3">Situação</th>
              <th className="px-4 py-3">Pago em</th>
              <th className="px-4 py-3">Ações</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-6 text-center text-ink-soft">Nenhuma cobrança criada ainda.</td></tr>
            )}
            {rows.map((i) => {
              const store = storeById.get(i.store_id);
              const late = i.status === "aberta" && i.due_date < today;
              return (
                <tr key={i.id} className="border-t border-line">
                  <td className="px-4 py-3 font-medium text-ink">{store?.name ?? "Loja removida"}</td>
                  <td className="px-4 py-3 text-ink-soft">{invoiceTitle(i)}<span className="block text-xs">{brDate(i.period_start)}</span></td>
                  <td className="px-4 py-3 text-ink-soft">{brDate(i.due_date)}</td>
                  <td className="px-4 py-3">{formatCurrency(i.amount_cents / 100)}</td>
                  <td className={`px-4 py-3 ${late ? "font-semibold text-status-danger" : "text-ink"}`}>
                    {late ? "Vencida" : statusLabel[i.status] ?? i.status}
                  </td>
                  <td className="px-4 py-3 text-ink-soft">{i.paid_at ? brDate(i.paid_at.slice(0, 10)) : "—"}</td>
                  <td className="px-4 py-3">{i.status === "aberta" ? <CancelChargeButton invoiceId={i.id} /> : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h2 className="mt-12 text-lg font-semibold text-ink">Assinaturas dos clientes</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Todas as assinaturas (lojas, sites, redes, anúncios, robô, curso e app quando existir), com status,
        próxima cobrança e situação do Pix Automático.
      </p>
      <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="bg-paper text-xs uppercase text-ink-soft">
            <tr><th className="px-4 py-3">Cliente</th><th className="px-4 py-3">Assinatura</th><th className="px-4 py-3">Valor</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Próxima cobrança</th><th className="px-4 py-3">Pix Automático</th></tr>
          </thead>
          <tbody>
            {assinaturas.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-ink-soft">Nenhuma assinatura ainda (ou migration 038/040 pendente).</td></tr>
            )}
            {assinaturas.map((a) => {
              const exibido = statusAssinatura(a, today, { suspendAfterDays: reguaSettings.suspend_after_days });
              return (
                <tr key={a.id} className="border-t border-line">
                  <td className="px-4 py-3 font-medium text-ink">{perfilById.get(a.user_id)?.full_name || "Cliente"}</td>
                  <td className="px-4 py-3 text-ink-soft">
                    {a.label || SERVICO_ASSINATURA_LABEL[a.service_kind] || a.service_kind}
                    <span className="block text-xs">{SERVICO_ASSINATURA_LABEL[a.service_kind] ?? a.service_kind}{a.origin === "legado" ? " · loja antiga unificada" : a.origin === "cadastro_loja" ? " · cadastro direto" : ""}</span>
                  </td>
                  <td className="px-4 py-3">{formatarReais(a.monthly_amount_cents)}/mês<span className="block text-xs text-ink-soft">1º mês {formatarReais(a.first_month_amount_cents)}</span></td>
                  <td className={`px-4 py-3 ${exibido === "atrasada" || exibido === "suspensa" ? "font-semibold text-status-danger" : "text-ink"}`}>
                    {ASSINATURA_STATUS_LABEL[exibido] ?? exibido}
                  </td>
                  <td className="px-4 py-3 text-ink-soft">{a.next_charge_at ? brDate(a.next_charge_at) : "a definir"}</td>
                  <td className="px-4 py-3 text-ink-soft">{PIX_AUTOMATICO_LABEL[a.pix_automatico_status] ?? a.pix_automatico_status}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-10">
        <ReguaCobrancaForm settings={reguaSettings} steps={reguaSteps} />
      </div>

      <h2 className="mt-12 text-lg font-semibold text-ink">Avisos da régua</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Registro de cada aviso. WhatsApp &quot;pendente de configuração&quot; é a fila para envio manual pelo link,
        até o provedor automático ser configurado.
      </p>
      <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="bg-paper text-xs uppercase text-ink-soft">
            <tr><th className="px-4 py-3">Quando</th><th className="px-4 py-3">Cliente</th><th className="px-4 py-3">Passo</th><th className="px-4 py-3">Canal</th><th className="px-4 py-3">Situação</th><th className="px-4 py-3">Ação</th></tr>
          </thead>
          <tbody>
            {avisos.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-ink-soft">Nenhum aviso ainda. A régua nasce desligada: ligue acima para começar.</td></tr>
            )}
            {avisos.map((aviso) => {
              const perfil = aviso.user_id ? perfilById.get(aviso.user_id) : undefined;
              const digits = whatsappDigits(perfil?.phone);
              return (
                <tr key={aviso.id} className="border-t border-line">
                  <td className="px-4 py-3 text-ink-soft">{new Date(aviso.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</td>
                  <td className="px-4 py-3 font-medium text-ink">{perfil?.full_name || "Cliente"}</td>
                  <td className="px-4 py-3 text-ink-soft">{aviso.step_key} · {aviso.period_key}</td>
                  <td className="px-4 py-3 text-ink-soft">{aviso.channel === "email" ? "E-mail" : "WhatsApp"}</td>
                  <td className="px-4 py-3 text-ink">
                    {aviso.status === "enviado" ? "Enviado" : aviso.status === "falhou" ? "Falhou" : "Pendente de configuração"}
                    {aviso.detail && <span className="block text-xs text-ink-soft">{aviso.detail}</span>}
                  </td>
                  <td className="px-4 py-3">
                    {aviso.channel === "whatsapp" && aviso.status !== "enviado" && digits ? (
                      <a href={`https://wa.me/${digits}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-navy underline">Abrir WhatsApp</a>
                    ) : "—"}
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
