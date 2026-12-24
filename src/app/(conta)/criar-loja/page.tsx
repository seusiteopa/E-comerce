import Link from "next/link";
import type { Metadata } from "next";
import Container from "@/components/ui/Container";
import CreateStoreForm from "@/components/conta/CreateStoreForm";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PRECO_LOJA_CENTS, formatarReais, primeiroMesCents } from "@/data/servicos";
import { grantPlatformAccess } from "@/lib/store/customer";

export const metadata: Metadata = { title: "Criar minha loja — Vecorion" };

export default async function CriarLojaPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams;
  const referralCode = typeof ref === "string" && /^[a-z0-9]{6,20}$/.test(ref) ? ref : undefined;
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  // Entrar de propósito no fluxo de criar loja é o que concede acesso ao
  // sistema — comprar numa loja, sozinho, nunca concede.
  if (user) await grantPlatformAccess(user.id);
  const { data: profileRow } = user ? await supabase.from("profiles").select("document").eq("id", user.id).maybeSingle() : { data: null };
  const needsCpf = Boolean(user) && !profileRow?.document;

  return (
    <section className="py-16 sm:py-20">
      <Container className="max-w-md">
        <h1 className="text-3xl font-semibold text-ink">Criar minha loja</h1>
        <p className="mt-2 text-sm text-ink-soft">Monte sua loja online em minutos: catálogo, pedidos, Pix, balcão e impressão de cupom.</p>
        <p className="mt-4 rounded-2xl border border-ciano/40 bg-navy-deep p-4 text-sm text-white">
          <strong className="text-ciano">1º mês {formatarReais(primeiroMesCents(PRECO_LOJA_CENTS))} (90% OFF)</strong>
          {" "}· depois {formatarReais(PRECO_LOJA_CENTS)}/mês por loja. Quer que a Vecorion monte para você?{" "}
          <Link href="/servicos/loja-virtual" className="font-semibold text-ciano underline">Veja a loja virtual</Link>.
        </p>

        {user ? (
          <CreateStoreForm needsCpf={needsCpf} referralCode={referralCode}             rootDomain={process.env.PLATFORM_ROOT_DOMAIN ?? null}
            monthlyFee={(PRECO_LOJA_CENTS / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
          />
        ) : (
          <div className="mt-8 flex flex-col gap-3 text-sm text-ink">
            <p>Primeiro, entre ou crie sua conta. Depois volte aqui para cadastrar a loja.</p>
            <Link href="/cadastro?redirecionar=/criar-loja" className="font-semibold text-navy underline">Criar conta</Link>
            <Link href="/login?redirecionar=/criar-loja" className="font-semibold text-navy underline">Já tenho conta — entrar</Link>
          </div>
        )}
      </Container>
    </section>
  );
}
