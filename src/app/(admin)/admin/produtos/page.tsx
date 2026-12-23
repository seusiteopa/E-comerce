import StoreLink from "@/components/store/StoreLink";
import AdminHeader from "@/components/admin/AdminHeader";
import Container from "@/components/ui/Container";
import AdminDataTable, { AdminColumn } from "@/components/admin/AdminDataTable";
import { LinkButton } from "@/components/ui/Button";
import { ProductTypeBadge } from "@/components/ui/Badge";
import DeleteProductButton from "@/components/admin/DeleteProductButton";
import ProductStatusSelect from "@/components/admin/ProductStatusSelect";
import ProductFeaturedToggle from "@/components/admin/ProductFeaturedToggle";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentStore } from "@/lib/store/current";
import { requireAdminProfile } from "@/lib/auth";
import { formatCurrency } from "@/lib/format";
import { ProductRow } from "@/types/database";
import ProductOrderList from "@/components/admin/ProductOrderList";
import { sortByDisplayOrder } from "@/lib/data/catalog";

export default async function AdminProdutosPage() {
  await requireAdminProfile();
  const supabase = await createSupabaseServerClient();
  const { id: storeId } = await getCurrentStore();
  const { data } = await supabase
    .from("products")
    .select("*, product_images(url, display_order, media_type)")
    .eq("store_id", storeId)
    .order("created_at", { ascending: false });
  const rows = (data ?? []) as (ProductRow & {
    product_images?: { url: string; display_order: number; media_type: string }[];
  })[];
  const vitrine = sortByDisplayOrder(rows.filter((r) => r.status === "ativo" && !r.hidden)).map((r) => ({
    id: r.id,
    name: r.name,
    type: r.type,
    featured: Boolean(r.featured),
    imageUrl: [...(r.product_images ?? [])]
      .sort((a, b) => a.display_order - b.display_order)
      .find((img) => img.media_type !== "video")?.url,
  }));

  const columns: AdminColumn<ProductRow>[] = [
    { header: "Nome", primary: true, cell: (r) => <StoreLink href={`/produtos/${r.slug}`} className="hover:underline">{r.name}</StoreLink> },
    { header: "Tipo", primary: true, cell: (r) => <ProductTypeBadge type={r.type} /> },
    { header: "Preço", cell: (r) => formatCurrency(Number(r.price)) },
    { header: "Status", primary: true, cell: (r) => <ProductStatusSelect productId={r.id} status={r.status as "ativo" | "inativo" | "rascunho"} /> },
    { header: "Destaque", primary: true, cell: (r) => <ProductFeaturedToggle productId={r.id} featured={Boolean(r.featured)} status={r.status} /> },
    {
      header: "Ações",
      primary: true,
      cell: (r) => (
        <div className="flex items-center gap-3">
          <StoreLink href={`/admin/produtos/${r.id}/editar`} className="text-xs font-semibold text-navy hover:underline">
            Editar
          </StoreLink>
          <DeleteProductButton productId={r.id} productName={r.name} />
        </div>
      ),
    },
  ];

  return (
    <>
      <AdminHeader title="Produtos" />
      <Container className="py-8">
        <ProductOrderList products={vitrine} />
        <div className="mb-5 flex justify-end">
          <LinkButton href="/admin/produtos/novo">Novo produto</LinkButton>
        </div>
        <AdminDataTable columns={columns} rows={rows} emptyLabel="Nenhum produto cadastrado ainda." />
      </Container>
    </>
  );
}
