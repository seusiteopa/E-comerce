import AdminHeader from "@/components/admin/AdminHeader";
import Container from "@/components/ui/Container";
import BannerForm from "@/components/admin/BannerForm";
import BannerOrderList from "@/components/admin/BannerOrderList";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentStore } from "@/lib/store/current";
import { requireAdminProfile } from "@/lib/auth";

interface BannerRow {
  id: string;
  title: string | null;
  image_url: string;
  link_url: string | null;
  position: string;
  active: boolean;
  media_type: string;
}

export default async function AdminBannersPage() {
  await requireAdminProfile();
  const supabase = await createSupabaseServerClient();
  const { id: storeId } = await getCurrentStore();
  const { data } = await supabase
    .from("banners")
    .select("id, title, image_url, link_url, position, active, media_type")
    .eq("store_id", storeId)
    .order("display_order");
  const rows = (data ?? []) as BannerRow[];

  return (
    <>
      <AdminHeader title="Banners" />
      <Container className="py-8">
        <p className="mb-6 max-w-2xl text-sm text-ink-soft">
          O banner &quot;Principal&quot; ativo aparece no topo da loja. Banner é só banner: a OG Image da loja é
          separada (Admin → Loja → Imagem OG da loja) e a do sistema é outra (Plataforma → Imagem de
          compartilhamento). Banner novo pronto para baixar e colocar: <a className="font-semibold underline" href="/social/banner-loja-vecorion-2100x700.jpg" download>banner-loja-vecorion-2100x700.jpg</a> · OG da loja: <a className="font-semibold underline" href="/social/og-loja-vecorion-1200x630.jpg" download>og-loja-vecorion-1200x630.jpg</a>
        </p>

        <div className="grid min-w-0 gap-8 lg:grid-cols-[1fr_1.2fr]">
          <BannerForm />

          <BannerOrderList banners={rows} />
        </div>
      </Container>
    </>
  );
}
