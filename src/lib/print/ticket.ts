import { createSupabaseServerClient } from "@/lib/supabase/server";
import "server-only";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { formatTicketLines, type Line, type TicketOrder, type ViaImpressao } from "@/lib/print/ticket-format";

export { formatTicketLines, testTicketLines, toPlainText, toThermerJson } from "@/lib/print/ticket-format";
export type { Line, TicketOrder, ViaImpressao } from "@/lib/print/ticket-format";

export async function buildTicketLines(
  orderId: string,
  storeId: string,
  client?: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  via: ViaImpressao = "ambas"
): Promise<Line[] | null> {
  // Com o cliente do próprio lojista, a leitura segue as regras do banco (pedidos e pagamentos da loja).
  const supabase = client ?? createSupabaseServiceClient();
  const baseSelect =
    "id, created_at, total, customer_name, channel, status, store_id, order_items(product_name_snapshot, unit_price_snapshot, quantity), payments(method, status)";
  let query = await supabase
    .from("orders")
    .select(`${baseSelect}, shipping_address, guest_phone, profiles(phone)`)
    .eq("id", orderId)
    .eq("store_id", storeId)
    .maybeSingle();
  if (query.error) {
    // Migration 037 pendente (sem shipping_address/guest_phone): cupom segue sem endereço.
    query = await supabase.from("orders").select(baseSelect).eq("id", orderId).eq("store_id", storeId).maybeSingle();
  }
  const order = query.data as Record<string, unknown> | null;
  if (!order) return null;
  const { data: store } = await supabase.from("stores").select("name").eq("id", storeId).maybeSingle();
  const payment = (order.payments as { method: string | null; status: string | null }[] | null)?.[0];
  const profile = order.profiles as { phone: string | null } | null;
  return formatTicketLines(
    {
      id: String(order.id),
      created_at: String(order.created_at),
      total: Number(order.total),
      customer_name: (order.customer_name as string) ?? null,
      customer_phone: (order.guest_phone as string) ?? profile?.phone ?? null,
      channel: String(order.channel),
      status: (order.status as string) ?? null,
      shipping_address: (order.shipping_address as Record<string, string | null>) ?? null,
      items: (order.order_items as TicketOrder["items"]) ?? [],
      payment_method: payment?.method ?? null,
      payment_status: payment?.status ?? null,
    },
    store?.name ?? "Pedido",
    via
  );
}

