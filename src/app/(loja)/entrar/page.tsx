import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Container from "@/components/ui/Container";
import StoreAuthForm from "@/components/loja/StoreAuthForm";
import { getCurrentStore } from "@/lib/store/current";
import { storeBasePath } from "@/lib/store/base-path";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Entrar",
  robots: { index: false, follow: false },
};

/**
 * Login do comprador DESTA loja. Separado do login do sistema Vecorion:
 * aqui a pessoa acompanha pedidos, downloads e rastreio desta loja.
 */
export default async function EntrarLojaPage({
  searchParams,
}: {
  searchParams: Promise<{ redirecionar?: string; resgate?: string }>;
}) {
  const { redirecionar, resgate } = await searchParams;
  const store = await getCurrentStore();
  const base = await storeBasePath();

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    const destino =
      redirecionar && redirecionar.startsWith("/") && !redirecionar.startsWith("//")
        ? redirecionar
        : `${base}/minha-conta${resgate ? `?resgate=${encodeURIComponent(resgate)}` : ""}`;
    redirect(destino);
  }

  const nextPath = resgate
    ? `${base}/minha-conta?resgate=${encodeURIComponent(resgate)}`
    : redirecionar;

  return (
    <section className="py-14 sm:py-20">
      <Container className="max-w-md">
        <p className="font-mono-label text-xs uppercase text-ink-soft">{store.name}</p>
        <h1 className="mt-2 text-3xl font-semibold text-ink">Minha conta nesta loja</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          Entre para acompanhar seus pedidos, baixar produtos digitais e ver o rastreio das suas
          compras na {store.name}.
        </p>
        <div className="animate-fade-slide mt-8 rounded-3xl border border-line bg-surface p-6 shadow-sm">
          <StoreAuthForm storeName={store.name} nextPath={nextPath} />
        </div>
        <p className="mt-6 text-center text-xs">
          <a href="/criar-loja" className="text-ink-soft/70 underline-offset-2 hover:text-ink hover:underline">
            Criar minha própria loja
          </a>
        </p>
      </Container>
    </section>
  );
}
