import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { getCurrentStore } from "@/lib/store/current";
import { ensureStoreCustomer } from "@/lib/store/customer";
import { canDownloadFromOrder } from "@/lib/store/customer-access";
import { generateDigitalDownloadLink } from "@/lib/integrations/storage/digital-delivery";
import { logger } from "@/lib/logger";

/**
 * Download de produto digital pela conta do comprador daquela loja.
 * Confere sessão + loja + pedido pago + comprador antes de entregar, e
 * entrega o arquivo por aqui — a URL permanente do arquivo nunca aparece
 * na página do comprador.
 * Uso: /lojas/<loja>/api/download?pedido=<id>&item=<id do item>
 */
export async function GET(request: NextRequest) {
  const orderId = request.nextUrl.searchParams.get("pedido");
  const itemId = request.nextUrl.searchParams.get("item");
  if (!orderId || !itemId) {
    return NextResponse.json({ error: "Pedido ou item não informado." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Entre na sua conta desta loja." }, { status: 401 });
  }

  const store = await getCurrentStore();
  const customer = await ensureStoreCustomer({ storeId: store.id, profileId: user.id });
  if (!customer) {
    return NextResponse.json({ error: "Conta desta loja indisponível." }, { status: 403 });
  }

  const service = createSupabaseServiceClient();
  const { data: order } = await service
    .from("orders")
    .select("id, store_id, profile_id, store_customer_id, status")
    .eq("id", orderId)
    .eq("store_id", store.id)
    .maybeSingle();
  if (!order || !canDownloadFromOrder(order, customer)) {
    return NextResponse.json({ error: "Pedido não encontrado nesta loja." }, { status: 404 });
  }

  const { data: item } = await service
    .from("order_items")
    .select("id, product_id, product_name_snapshot, product_type_snapshot")
    .eq("id", itemId)
    .eq("order_id", order.id)
    .maybeSingle();
  if (!item || item.product_type_snapshot !== "digital" || !item.product_id) {
    return NextResponse.json({ error: "Item digital não encontrado neste pedido." }, { status: 404 });
  }

  const link = await generateDigitalDownloadLink(item.product_id).catch(() => null);
  if (!link) {
    return NextResponse.json({ error: "Arquivo indisponível no momento." }, { status: 404 });
  }

  try {
    const upstream = await fetch(link);
    if (!upstream.ok || !upstream.body) throw new Error(`upstream ${upstream.status}`);
    const fileName = `${item.product_name_snapshot.replace(/[^\w\- ]+/g, "").trim() || "produto-digital"}.pdf`;
    return new NextResponse(upstream.body, {
      headers: {
        "Content-Type": upstream.headers.get("content-type") ?? "application/octet-stream",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "private, no-store",
        ...(upstream.headers.get("content-length")
          ? { "Content-Length": upstream.headers.get("content-length")! }
          : {}),
      },
    });
  } catch (error) {
    logger.error("Falha ao entregar download digital", { orderId: order.id, error: String(error) });
    return NextResponse.json({ error: "Não foi possível baixar agora. Tente de novo." }, { status: 502 });
  }
}
