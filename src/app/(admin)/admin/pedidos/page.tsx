import AdminHeader from "@/components/admin/AdminHeader";
import Container from "@/components/ui/Container";
import AdminDataTable, { AdminColumn } from "@/components/admin/AdminDataTable";
import OrderStatusSelect from "@/components/admin/OrderStatusSelect";
import OrderTrackingForm from "@/components/admin/OrderTrackingForm";
import PrintOrderButton from "@/components/admin/PrintOrderButton";
import PrinterControls from "@/components/admin/PrinterControls";
import NovoPedidoAlert from "@/components/admin/NovoPedidoAlert";
import PushToggle from "@/components/admin/PushToggle";
import { groupOrderLines } from "@/lib/pedidos/agrupar";
import { StatusPill } from "@/components/ui/Badge";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentStore } from "@/lib/store/current";
import { requireAdminProfile } from "@/lib/auth";
import { formatCurrency } from "@/lib/format";

interface OrderRowView {
  id: string;
  created_at: string;
  status: string;
  total: number;
  payer_email: string | null;
  channel: string;
  customer_name: string | null;
  tracking_code: string | null;
  carrier: string | null;
  payments: { status: string; method: string | null }[];
  profiles: { full_name: string | null; phone: string | null } | null;
  order_items: { product_name_snapshot: string; product_type_snapshot: string; quantity: number; unit_price_snapshot: number; products: { short_description: string | null } | null }[];
}

function paymentMethodLabel(method: string | null | undefined): string {
  const labels: Record<string, string> = { pix: "Pix", cartao: "Cartão de crédito", credito: "Cartão de crédito", debito: "Cartão de débito", boleto: "Boleto", dinheiro: "Dinheiro" };
  return method ? labels[method] ?? method : "Pix ou cartão";
}

export default async function AdminPedidosPage() {
  await requireAdminProfile();
  const supabase = await createSupabaseServerClient();
  const currentStore = await getCurrentStore();
  const storeId = currentStore.id;
  const storeType = currentStore.store_type;
  let { data, error } = await supabase
    .from("orders")
    .select("id, created_at, status, total, payer_email, channel, customer_name, tracking_code, carrier, payments(status, method), profiles(full_name, phone), order_items(product_name_snapshot, product_type_snapshot, quantity, unit_price_snapshot, products(short_description))")
    .eq("store_id", storeId)
    .order("created_at", { ascending: false });
  if (error) {
    // Migration 048 ainda não aplicada: lista sem rastreio, como antes.
    const fallback = await supabase
      .from("orders")
      .select("id, created_at, status, total, payer_email, channel, customer_name, payments(status, method), profiles(full_name, phone), order_items(product_name_snapshot, product_type_snapshot, quantity, unit_price_snapshot, products(short_description))")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });
    data = (fallback.data ?? []).map((row) => ({ ...row, tracking_code: null, carrier: null })) as typeof data;
  }

  const rows = (data ?? []) as unknown as OrderRowView[];

  const columns: AdminColumn<OrderRowView>[] = [
    { header: "Pedido", primary: true, cell: (r) => `#${r.id.slice(0, 8)}` },
    { header: "Cliente", primary: true, cell: (r) => (r.channel === "balcao" ? `Balcão${r.customer_name ? ` · ${r.customer_name}` : ""}` : r.profiles?.full_name || r.customer_name || "—") },
    { header: "Telefone", primary: true, cell: (r) => r.profiles?.phone || "—" },
    { header: "E-mail", primary: true, cell: (r) => r.payer_email ?? "—" },
    { header: "Data e hora", primary: true, cell: (r) => new Date(r.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }) },
    { header: "Produtos", primary: true, cell: (r) => (
      <div className="flex flex-col gap-2">
        {groupOrderLines(
          (r.order_items ?? []).map((it) => ({
            name: it.product_name_snapshot,
            quantity: it.quantity,
            unitPrice: Number(it.unit_price_snapshot),
            type: it.product_type_snapshot === "digital" && storeType === "curso" ? "curso" : it.product_type_snapshot,
          }))
        ).map((section) => (
          <div key={section.key}>
            <p className="font-mono-label text-xs uppercase text-ink-soft">{section.label}</p>
            {section.lines.map((line, idx) => (
              <p key={idx} className="font-medium">{line.quantity}× {line.name} · {formatCurrency(line.unitPrice * line.quantity)}</p>
            ))}
          </div>
        ))}
        {(r.order_items ?? []).length === 0 && <span>—</span>}
      </div>
    ) },
    { header: "Total", primary: true, cell: (r) => formatCurrency(Number(r.total)) },
    { header: "Forma de pagamento", primary: true, cell: (r) => `${paymentMethodLabel(r.payments?.[0]?.method)} · ${r.payments?.[0]?.status ?? "pendente"}` },
    { header: "Status", primary: true, cell: (r) => <OrderStatusSelect orderId={r.id} currentStatus={r.status} /> },
    {
      header: "Rastreio",
      cell: (r) =>
        (r.order_items ?? []).some((it) => it.product_type_snapshot === "fisico") ? (
          <OrderTrackingForm orderId={r.id} trackingCode={r.tracking_code} carrier={r.carrier} />
        ) : (
          "—"
        ),
    },
    { header: "Cupom", cell: (r) => <PrintOrderButton orderId={r.id} compact /> },
  ];

  return (
    <>
      <AdminHeader title="Pedidos" />
      <Container className="py-8">
        <div className="mb-4"><PushToggle /></div>
        <NovoPedidoAlert knownPaidIds={rows.filter((r) => r.status === "pago" && r.channel !== "balcao").map((r) => r.id)} />
      <div className="mb-5">
        <PrinterControls />
      </div>
        <AdminDataTable columns={columns} rows={rows} emptyLabel="Nenhum pedido ainda." />
      </Container>
    </>
  );
}
