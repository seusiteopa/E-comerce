import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Container from "@/components/ui/Container";
import EmptyState from "@/components/ui/EmptyState";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { listBuyerStores } from "@/lib/store/customer";

export const metadata: Metadata = {
  title: "Lojas onde sou cliente",
  robots: { index: false, follow: false },
};

/**
 * Lista das lojas onde a pessoa é compradora. Cada loja tem a conta dela:
 * pedidos e downloads de uma não aparecem na outra.
 */
export default async function MinhasLojasPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?redirecionar=/minhas-lojas");

  const stores = await listBuyerStores(user.id);

  return (
    <section className="py-14 sm:py-20">
      <Container className="max-w-2xl">
        <h1 className="text-3xl font-semibold text-ink">Lojas onde sou cliente</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          Cada loja tem a sua conta: pedidos, downloads e rastreio ficam separados por loja.
        </p>

        {stores.length === 0 ? (
          <div className="mt-8">
            <EmptyState
              title="Você ainda não é cliente de nenhuma loja"
              description="Quando comprar numa loja e criar sua conta nela, ela aparece aqui."
            />
          </div>
        ) : (
          <ul className="mt-8 flex flex-col gap-3">
            {stores.map((store) => (
              <li key={store.slug}>
                <Link
                  href={`/lojas/${store.slug}/minha-conta`}
                  className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-navy/40 hover:shadow-md"
                >
                  {store.logo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={store.logo_url} alt="" className="h-12 w-12 rounded-full object-cover" />
                  ) : (
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-navy text-lg font-semibold text-white">
                      {store.name.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span>
                    <span className="block font-semibold text-ink">{store.name}</span>
                    <span className="block text-sm text-ink-soft">Pedidos, downloads e rastreio nesta loja</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <p className="mt-10 text-center text-xs">
          <a href="/criar-loja" className="text-ink-soft/70 underline-offset-2 hover:text-ink hover:underline">
            Criar minha própria loja
          </a>
        </p>
      </Container>
    </section>
  );
}
