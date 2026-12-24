import AdminHeader from "@/components/admin/AdminHeader";
import Container from "@/components/ui/Container";
import AdminDataTable, { AdminColumn } from "@/components/admin/AdminDataTable";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentStore } from "@/lib/store/current";
import { requireAdminProfile } from "@/lib/auth";
import { formatDate } from "@/lib/format";

interface ClienteRow {
  id: string;
  nome: string;
  telefone: string | null;
  email: string | null;
  marketing: boolean;
  desde: string;
}

/**
 * Clientes DESTA loja: cadastro de comprador da loja (store_customers),
 * com nome/telefone/consentimento dados nesta loja — sem expor dados que
 * a pessoa tem em outras lojas ou no sistema.
 */
export default async function AdminClientesPage() {
  await requireAdminProfile();
  const supabase = await createSupabaseServerClient();
  const { id: storeId } = await getCurrentStore();

  const { data: customers, error } = await supabase
    .from("store_customers")
    .select("id, full_name, phone, marketing_consent, created_at, profile_id")
    .eq("store_id", storeId)
    .order("created_at", { ascending: false });

  let rows: ClienteRow[] = [];
  if (!error && customers) {
    // E-mail vem dos pedidos desta loja (payer_email), não do perfil global.
    const { data: orders } = await supabase
      .from("orders")
      .select("store_customer_id, payer_email, customer_name, guest_phone, created_at")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });
    const emailByCustomer = new Map<string, string>();
    const guestRows: ClienteRow[] = [];
    const seenGuests = new Set<string>();
    for (const order of orders ?? []) {
      if (order.store_customer_id && order.payer_email && !emailByCustomer.has(order.store_customer_id)) {
        emailByCustomer.set(order.store_customer_id, order.payer_email);
      }
      if (!order.store_customer_id && order.payer_email && !seenGuests.has(order.payer_email)) {
        seenGuests.add(order.payer_email);
        guestRows.push({
          id: `visitante-${order.payer_email}`,
          nome: order.customer_name ? `${order.customer_name} (visitante)` : "Visitante",
          telefone: order.guest_phone ?? null,
          email: order.payer_email,
          marketing: false,
          desde: order.created_at,
        });
      }
    }
    rows = [
      ...customers.map((c) => ({
        id: c.id,
        nome: c.full_name || "—",
        telefone: c.phone,
        email: emailByCustomer.get(c.id) ?? null,
        marketing: c.marketing_consent,
        desde: c.created_at,
      })),
      ...guestRows,
    ];
  } else {
    // Migration 048 ainda não aplicada: comportamento antigo por pedidos.
    const { data: buyers } = await supabase.from("orders").select("profile_id").eq("store_id", storeId);
    const ids = [...new Set((buyers ?? []).map((o) => o.profile_id).filter((v): v is string => Boolean(v)))];
    const { data } = ids.length
      ? await supabase.from("profiles").select("id, full_name, phone, created_at").in("id", ids).order("created_at", { ascending: false })
      : { data: [] };
    rows = (data ?? []).map((p) => ({
      id: p.id,
      nome: p.full_name || "—",
      telefone: p.phone,
      email: null,
      marketing: false,
      desde: p.created_at,
    }));
  }

  const columns: AdminColumn<ClienteRow>[] = [
    { header: "Nome", primary: true, cell: (r) => r.nome },
    { header: "Telefone", primary: true, cell: (r) => r.telefone ?? "—" },
    { header: "E-mail", primary: true, cell: (r) => r.email ?? "—" },
    { header: "Aceita ofertas", cell: (r) => (r.marketing ? "Sim" : "Não") },
    { header: "Cliente desde", cell: (r) => formatDate(r.desde) },
  ];

  return (
    <>
      <AdminHeader title="Clientes" />
      <Container className="py-8">
        <AdminDataTable columns={columns} rows={rows} emptyLabel="Nenhum cliente cadastrado ainda." />
      </Container>
    </>
  );
}
