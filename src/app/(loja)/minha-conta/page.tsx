import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Container from "@/components/ui/Container";
import EmptyState from "@/components/ui/EmptyState";
import { LinkButton } from "@/components/ui/Button";
import { StatusPill } from "@/components/ui/Badge";
import StoreLink from "@/components/store/StoreLink";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { getCurrentStore } from "@/lib/store/current";
import { storeBasePath } from "@/lib/store/base-path";
import { ensureStoreCustomer } from "@/lib/store/customer";
import { orderBelongsToStoreCustomer } from "@/lib/store/customer-access";
import { formatCurrency, formatDate } from "@/lib/format";
import { groupOrderLines } from "@/lib/pedidos/agrupar";
import type { OrderStatus, PaymentStatus } from "@/types";
import {
  claimOrderAction,
  createStoreAddressAction,
  deleteStoreAddressAction,
  storeLogoutAction,
  updateStoreCustomerAction,
} from "@/actions/loja-cliente";

export const metadata: Metadata = {
  title: "Minha conta",
  robots: { index: false, follow: false },
};

interface OrderView {
  id: string;
  store_id: string;
  profile_id: string | null;
  store_customer_id: string | null;
  status: string;
  total: number;
  created_at: string;
  tracking_code: string | null;
  carrier: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  payments: { status: string }[] | null;
  order_items: {
    id: string;
    product_id: string | null;
    product_name_snapshot: string;
    product_type_snapshot: string;
    quantity: number;
    unit_price_snapshot: number;
  }[];
}

/**
 * Conta do comprador DESTA loja: pedidos, downloads, rastreio, endereços
 * e dados — só desta loja. Não é o painel do sistema Vecorion.
 */
export default async function MinhaContaLojaPage({
  searchParams,
}: {
  searchParams: Promise<{ resgate?: string; aviso?: string; erro?: string }>;
}) {
  const { resgate, aviso, erro } = await searchParams;
  const store = await getCurrentStore();
  const base = await storeBasePath();

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    redirect(`${base}/entrar${resgate ? `?resgate=${encodeURIComponent(resgate)}` : ""}`);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, phone")
    .eq("id", user.id)
    .maybeSingle();

  const customer = await ensureStoreCustomer({
    storeId: store.id,
    profileId: user.id,
    fullName: profile?.full_name ?? null,
    phone: profile?.phone ?? null,
  });

  const service = createSupabaseServiceClient();
  let orders: OrderView[] = [];
  let addresses: {
    id: string;
    label: string;
    zip_code: string;
    street: string;
    number: string;
    complement: string | null;
    neighborhood: string;
    city: string;
    state: string;
  }[] = [];
  let favorites: { product_id: string; products: { name: string; slug: string } | null }[] = [];

  if (customer) {
    const { data } = await service
      .from("orders")
      .select(
        "id, store_id, profile_id, store_customer_id, status, total, created_at, tracking_code, carrier, shipped_at, delivered_at, payments(status), order_items(id, product_id, product_name_snapshot, product_type_snapshot, quantity, unit_price_snapshot)"
      )
      .eq("store_id", store.id)
      .or(`store_customer_id.eq.${customer.id},and(store_customer_id.is.null,profile_id.eq.${user.id})`)
      .order("created_at", { ascending: false });
    // Segunda conferência no código: pedido de outra loja nunca entra aqui.
    orders = ((data ?? []) as unknown as OrderView[]).filter((order) =>
      orderBelongsToStoreCustomer(order, customer)
    );

    const { data: addressRows } = await service
      .from("addresses")
      .select("id, label, zip_code, street, number, complement, neighborhood, city, state")
      .eq("store_customer_id", customer.id)
      .order("created_at", { ascending: true });
    addresses = addressRows ?? [];

    const { data: favoriteRows } = await service
      .from("favorites")
      .select("product_id, products(name, slug)")
      .eq("store_customer_id", customer.id);
    favorites = (favoriteRows ?? []) as unknown as typeof favorites;
  }

  const firstName = (customer?.full_name ?? profile?.full_name ?? "").trim().split(/\s+/)[0];

  return (
    <section className="py-10 sm:py-14">
      <Container className="max-w-3xl">
        <p className="font-mono-label text-xs uppercase text-ink-soft">{store.name}</p>
        <h1 className="mt-2 text-3xl font-semibold text-ink">
          {firstName ? `Olá, ${firstName}` : "Minha conta"}
        </h1>
        <p className="mt-1 text-sm text-ink-soft">
          Seus pedidos, downloads e rastreio nesta loja.
        </p>

        {aviso && (
          <p role="status" className="mt-6 rounded-2xl border border-status-success/40 bg-surface p-4 text-sm font-medium text-status-success">{aviso}</p>
        )}
        {erro && (
          <p role="alert" className="mt-6 rounded-2xl border border-status-danger/40 bg-surface p-4 text-sm font-medium text-status-danger">{erro}</p>
        )}
        {resgate && (
          <div className="mt-6 rounded-2xl border border-ciano/50 bg-surface p-5">
            <h2 className="text-base font-semibold text-ink">Vincular pedido a esta conta</h2>
            <p className="mt-1 text-sm text-ink-soft">
              Você abriu o link que enviamos para o e-mail da compra. Toque para vincular o pedido
              à sua conta na {store.name}.
            </p>
            <form action={claimOrderAction} className="mt-4">
              <input type="hidden" name="token" value={resgate} />
              <button type="submit" className="rounded-full bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">
                Vincular meu pedido
              </button>
            </form>
          </div>
        )}

        <h2 className="mt-10 text-xl font-semibold text-ink">Meus pedidos</h2>
        {orders.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="Você ainda não tem pedidos nesta loja"
              description="Quando comprar aqui, o pedido, o download e o rastreio aparecem nesta página."
              action={<LinkButton href={`${base}/produtos`}>Ver produtos</LinkButton>}
            />
          </div>
        ) : (
          <ul className="mt-4 flex flex-col gap-4">
            {orders.map((order) => {
              const paid = ["pago", "em_separacao", "enviado", "entregue"].includes(order.status);
              const digitalItems = (order.order_items ?? []).filter(
                (i) => i.product_type_snapshot === "digital" && i.product_id
              );
              const hasPhysical = (order.order_items ?? []).some(
                (i) => i.product_type_snapshot === "fisico"
              );
              return (
                <li key={order.id} className="rounded-2xl border border-line bg-surface p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-mono-label text-xs text-ink-soft">#{order.id.slice(0, 8)}</p>
                      <p className="text-xs text-ink-soft">{formatDate(order.created_at)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusPill status={order.status as OrderStatus} kind="order" />
                      <StatusPill status={(order.payments?.[0]?.status ?? "pendente") as PaymentStatus} kind="payment" />
                    </div>
                  </div>

                  <div className="mt-4 flex flex-col gap-4 border-t border-line pt-4">
                    {groupOrderLines(
                      (order.order_items ?? []).map((i) => ({
                        name: i.product_name_snapshot,
                        quantity: i.quantity,
                        unitPrice: Number(i.unit_price_snapshot),
                        type: i.product_type_snapshot,
                      }))
                    ).map((section) => (
                      <div key={section.key}>
                        <p className="font-mono-label text-xs uppercase text-ink-soft">{section.label}</p>
                        <ul className="mt-2 flex flex-col gap-1">
                          {section.lines.map((line, idx) => (
                            <li key={idx} className="flex items-center justify-between gap-3 text-sm text-ink">
                              <span>{line.quantity}× {line.name}</span>
                              <span className="shrink-0">{formatCurrency(line.unitPrice * line.quantity)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}

                    {paid && digitalItems.length > 0 && (
                      <div className="flex flex-wrap gap-3">
                        {digitalItems.map((item) => (
                          <a
                            key={item.id}
                            href={`${base}/api/download?pedido=${order.id}&item=${item.id}`}
                            className="text-sm font-semibold text-navy underline"
                          >
                            Baixar {item.product_name_snapshot} →
                          </a>
                        ))}
                      </div>
                    )}

                    {hasPhysical && (
                      <div className="rounded-xl bg-paper p-4 text-sm text-ink">
                        <p className="font-medium">Entrega</p>
                        {order.delivered_at ? (
                          <p className="mt-1 text-ink-soft">Entregue em {formatDate(order.delivered_at)}.</p>
                        ) : order.tracking_code ? (
                          <p className="mt-1 text-ink-soft">
                            {order.carrier ? `${order.carrier} · ` : ""}Código de rastreio:{" "}
                            <span className="font-mono-label text-ink">{order.tracking_code}</span>
                            {order.shipped_at ? ` · enviado em ${formatDate(order.shipped_at)}` : ""}
                          </p>
                        ) : order.shipped_at ? (
                          <p className="mt-1 text-ink-soft">Enviado em {formatDate(order.shipped_at)}. O código de rastreio aparece aqui assim que a loja informar.</p>
                        ) : (
                          <p className="mt-1 text-ink-soft">Aguardando envio. O rastreio aparece aqui quando a loja despachar.</p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
                    <span className="text-sm text-ink-soft">Total</span>
                    <span className="text-sm font-semibold text-ink">{formatCurrency(order.total)}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {favorites.length > 0 && (
          <>
            <h2 className="mt-10 text-xl font-semibold text-ink">Favoritos nesta loja</h2>
            <ul className="mt-4 flex flex-col gap-2">
              {favorites.map((fav) => (
                <li key={fav.product_id} className="rounded-xl border border-line bg-surface px-4 py-3 text-sm">
                  {fav.products ? (
                    <StoreLink href={`/produtos/${fav.products.slug}`} className="font-medium text-navy hover:underline">
                      {fav.products.name}
                    </StoreLink>
                  ) : (
                    "Produto"
                  )}
                </li>
              ))}
            </ul>
          </>
        )}

        <h2 className="mt-10 text-xl font-semibold text-ink">Endereços nesta loja</h2>
        {addresses.length > 0 && (
          <ul className="mt-4 flex flex-col gap-3">
            {addresses.map((address) => (
              <li key={address.id} className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface p-4 text-sm">
                <span>
                  <span className="font-medium text-ink">{address.label}</span>
                  <span className="block text-ink-soft">
                    {address.street}, {address.number}
                    {address.complement ? ` · ${address.complement}` : ""} — {address.neighborhood},{" "}
                    {address.city}/{address.state} · CEP {address.zip_code}
                  </span>
                </span>
                <form action={deleteStoreAddressAction}>
                  <input type="hidden" name="addressId" value={address.id} />
                  <button type="submit" className="shrink-0 text-sm font-semibold text-status-danger hover:underline">
                    Remover
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <details className="mt-4 rounded-2xl border border-line bg-surface p-5">
          <summary className="cursor-pointer text-sm font-semibold text-ink">Adicionar endereço</summary>
          <form action={createStoreAddressAction} className="mt-4 grid gap-3 sm:grid-cols-2">
            {[
              { name: "label", label: "Nome do endereço", placeholder: "Principal" },
              { name: "zipCode", label: "CEP", required: true },
              { name: "street", label: "Rua", required: true },
              { name: "number", label: "Número", required: true },
              { name: "complement", label: "Complemento" },
              { name: "neighborhood", label: "Bairro", required: true },
              { name: "city", label: "Cidade", required: true },
              { name: "state", label: "UF", required: true },
            ].map((field) => (
              <label key={field.name} className="text-sm text-ink">
                {field.label}
                <input
                  name={field.name}
                  required={field.required}
                  placeholder={field.placeholder}
                  maxLength={field.name === "state" ? 2 : undefined}
                  className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm outline-none focus:border-navy"
                />
              </label>
            ))}
            <button type="submit" className="rounded-full bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 sm:col-span-2">
              Salvar endereço nesta loja
            </button>
          </form>
        </details>

        <h2 className="mt-10 text-xl font-semibold text-ink">Meus dados nesta loja</h2>
        <form action={updateStoreCustomerAction} className="mt-4 rounded-2xl border border-line bg-surface p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm text-ink">
              Nome
              <input name="fullName" defaultValue={customer?.full_name ?? profile?.full_name ?? ""} className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm outline-none focus:border-navy" />
            </label>
            <label className="text-sm text-ink">
              Telefone / WhatsApp
              <input name="phone" defaultValue={customer?.phone ?? profile?.phone ?? ""} className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm outline-none focus:border-navy" />
            </label>
          </div>
          <label className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-ink-soft">
            <input type="checkbox" name="marketingConsent" defaultChecked={customer?.marketing_consent ?? false} className="mt-0.5 h-4 w-4 shrink-0 accent-[#173F82]" />
            <span>Quero receber ofertas e novidades da {store.name}.</span>
          </label>
          <button type="submit" className="mt-4 rounded-full bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">
            Salvar dados
          </button>
        </form>

        <div className="mt-10 flex flex-wrap items-center gap-4 border-t border-line pt-6">
          <form action={storeLogoutAction}>
            <button type="submit" className="text-sm font-semibold text-ink hover:underline">
              Sair da conta
            </button>
          </form>
          <a href="/minhas-lojas" className="text-sm text-ink-soft hover:underline">
            Lojas onde sou cliente
          </a>
          {/* Discreto: quem quiser montar a própria loja entra no sistema. */}
          <a href="/criar-loja" className="ml-auto text-xs text-ink-soft/70 underline-offset-2 hover:text-ink hover:underline">
            Criar minha própria loja
          </a>
        </div>
      </Container>
    </section>
  );
}
