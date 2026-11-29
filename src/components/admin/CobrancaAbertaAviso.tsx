import StoreLink from "@/components/store/StoreLink";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { getCurrentStore } from "@/lib/store/current";
import { formatCurrency } from "@/lib/format";

/** Faixa no topo do painel da loja quando há cobrança em aberto, com atalho para pagar por Pix. */
export default async function CobrancaAbertaAviso() {
  const store = await getCurrentStore();
  if (store.is_platform_owned) return null;
  const { data } = await createSupabaseServiceClient()
    .from("billing_invoices")
    .select("amount_cents, due_date")
    .eq("store_id", store.id)
    .eq("status", "aberta");
  const open = data ?? [];
  if (open.length === 0) return null;
  const total = open.reduce((sum, i) => sum + i.amount_cents, 0);
  const today = new Date().toISOString().slice(0, 10);
  const late = open.some((i) => i.due_date < today);

  return (
    <div role="status" className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm ${late ? "bg-status-danger-bg text-status-danger" : "bg-status-warning-bg text-status-warning"}`}>
      <span className="font-medium">
        {late ? "Você tem cobrança vencida" : "Você tem uma cobrança em aberto"}: {formatCurrency(total / 100)}.
      </span>
      <StoreLink href="/admin/pagamentos" className="rounded-full bg-navy px-4 py-1.5 text-xs font-semibold text-white hover:opacity-90">Pagar com Pix</StoreLink>
    </div>
  );
}
