import FaturaPix from "@/components/admin/FaturaPix";
import AdminHeader from "@/components/admin/AdminHeader";
import Container from "@/components/ui/Container";
import DisconnectMercadoPagoButton from "@/components/admin/DisconnectMercadoPagoButton";
import { requireStoreFinanceAdmin } from "@/lib/auth";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { formatDate, formatCurrency } from "@/lib/format";
import { invoiceTitle } from "@/lib/billing/avulsa";
import { paymentConnectionState } from "@/lib/integrations/mercadopago/connection-status";

export default async function AdminPagamentosPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | undefined }> }) {
  const { store } = await requireStoreFinanceAdmin();
  const params = await searchParams;
  const supabase = createSupabaseServiceClient();

  const { data: openInvoices } = await supabase
    .from("billing_invoices")
    .select("id, kind, description, amount_cents, due_date")
    .eq("store_id", store.id)
    .eq("status", "aberta")
    .order("due_date", { ascending: true });
  const today = new Date().toISOString().slice(0, 10);
  const { data: conn } = await supabase.from("store_payment_connections").select("status, provider_user_id, expires_at, access_token_encrypted").eq("store_id", store.id).maybeSingle();

  const mp = paymentConnectionState({
    isPlatformOwned: store.is_platform_owned,
    platformTokenConfigured: Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN),
    connectionStatus: conn?.status,
    hasStoredToken: Boolean(conn?.access_token_encrypted),
  });
  const connected = mp.connected;

  return (
    <>
      <AdminHeader title="Pagamentos" />
      <Container className="flex max-w-2xl flex-col gap-6 py-8">
        {params.conectado && <p role="status" className="rounded-xl border border-line bg-surface p-4 text-sm">Mercado Pago conectado. Sua loja já pode receber pagamentos online.</p>}
        {params.assinatura && <p role="status" className="rounded-xl border border-line bg-surface p-4 text-sm">Obrigado! Assim que o banco confirmar a autorização, o status abaixo é atualizado.</p>}
        {params.erro && <p role="alert" className="rounded-xl border border-line bg-surface p-4 text-sm text-status-danger">Não foi possível concluir a operação. Tente novamente em instantes.</p>}

        <section className="rounded-2xl border border-line bg-surface p-6">
          <h2 className="text-base font-semibold text-ink">Receber pagamentos (Mercado Pago)</h2>
          {store.is_platform_owned ? (
            <p className="mt-2 text-sm text-ink-soft">
              {connected
                ? "Esta é a loja principal da plataforma e a conta Mercado Pago principal está conectada — ela recebe as vendas da loja."
                : `Esta é a loja principal da plataforma, mas a conta Mercado Pago principal ainda não está configurada. ${mp.nextStep ?? ""}`}
            </p>
          ) : connected ? (
            <>
              <p className="mt-2 text-sm text-ink-soft">
                Conectado à sua conta Mercado Pago{conn?.expires_at ? ` (autorização renovada automaticamente; vence em ${formatDate(conn.expires_at)})` : ""}. O dinheiro das vendas cai direto na sua conta.
              </p>
              <div className="mt-4"><DisconnectMercadoPagoButton /></div>
            </>
          ) : (
            <>
              <p className="mt-2 text-sm text-ink-soft">
                {conn?.status === "expirado"
                  ? "A conexão expirou. Conecte de novo para voltar a receber pagamentos online."
                  : "Para receber as vendas da sua loja, você precisa ter uma conta no Mercado Pago. Se ainda não tem, crie uma gratuitamente no site do Mercado Pago. Depois, clique em Conectar Mercado Pago, autorize a conexão e volte para cá. Sem essa conexão, sua loja não consegue receber pagamentos de Pix nem de cartão. O dinheiro das vendas cai direto na sua conta do Mercado Pago. Como funcionam as taxas: o cliente paga exatamente o preço que você definiu. Por exemplo, um produto de R$ 100 é pago por R$ 100 pelo cliente. Sobre esse valor, o Mercado Pago desconta a taxa da venda, e o restante cai na sua conta. A Vecorion não fica com nenhuma parte das vendas: só envia uma cobrança, quando combinado, pelo uso da plataforma."}
              </p>
              <div className="mt-4">{/* <a> comum (não <Link>): evita o pré-carregamento do Next iniciar a conexão sem o clique */}
                <a
                  href={`/api/mercadopago/oauth/start?loja=${encodeURIComponent(store.slug)}`}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-farol px-6 py-3 text-sm font-semibold text-ink shadow-sm transition-colors duration-200 hover:bg-farol-deep"
                >
                  Conectar Mercado Pago
                </a></div>
            </>
          )}
        </section>

        {(openInvoices ?? []).map((inv) => (
          <FaturaPix
            key={inv.id}
            invoiceId={inv.id}
            title={invoiceTitle(inv)}
            amountLabel={formatCurrency(inv.amount_cents / 100)}
            dueLabel={new Date(`${inv.due_date}T12:00:00Z`).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}
            late={inv.due_date < today}
          />
        ))}
      </Container>
    </>
  );
}
