import AdminHeader from "@/components/admin/AdminHeader";
import Container from "@/components/ui/Container";
import RestauranteConfigForm from "@/components/admin/RestauranteConfigForm";
import StoreLink from "@/components/store/StoreLink";
import { requireAdminProfile } from "@/lib/auth";
import { getCurrentStore } from "@/lib/store/current";
import { getSiteSettings } from "@/lib/data/site-settings";
import { isRestaurante, restauranteConfig } from "@/lib/store/restaurante";

export default async function AdminRestaurantePage() {
  await requireAdminProfile({ allowUnpaid: true });
  const store = await getCurrentStore();

  if (!isRestaurante(store.store_type)) {
    return (
      <>
        <AdminHeader title="Restaurante" />
        <Container className="max-w-2xl py-8">
          <p className="text-sm text-ink-soft">
            Esta tela é do sistema de restaurante/lanchonete, serviço separado da loja. Esta conta é uma loja;
            para restaurante, crie o serviço próprio em{" "}
            <a href="/criar-restaurante" className="font-semibold text-navy underline">criar meu restaurante</a>.
          </p>
        </Container>
      </>
    );
  }

  const settings = await getSiteSettings();
  return (
    <>
      <AdminHeader title="Meu restaurante" />
      <Container className="max-w-2xl py-8">
        <p className="mb-6 text-sm text-ink-soft">
          Entrega, retirada, tempo de preparo, pedido mínimo, taxa de entrega e região atendida aparecem no seu
          cardápio. O cardápio em si fica em{" "}
          <StoreLink href="/admin/produtos" className="font-semibold text-navy hover:underline">Itens do cardápio</StoreLink>,
          os banners e a logo em{" "}
          <StoreLink href="/admin/banners" className="font-semibold text-navy hover:underline">Banners</StoreLink> e{" "}
          <StoreLink href="/admin/loja" className="font-semibold text-navy hover:underline">Meu restaurante</StoreLink>,
          e o horário de funcionamento em{" "}
          <StoreLink href="/admin/horario" className="font-semibold text-navy hover:underline">Horário</StoreLink>.
        </p>
        <RestauranteConfigForm config={restauranteConfig(settings)} />
      </Container>
    </>
  );
}
