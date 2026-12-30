import Link from "next/link";
import type { Metadata } from "next";
import Container from "@/components/ui/Container";
import CreateStoreForm from "@/components/conta/CreateStoreForm";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatarReais, primeiroMesCents } from "@/data/servicos";
import { getPrecosConfigurados } from "@/lib/billing/precos-servicos";
import { grantPlatformAccess } from "@/lib/store/customer";

export const metadata: Metadata = { title: "Criar meu restaurante — Vecorion" };

/**
 * Criação do sistema de restaurante/lanchonete: serviço à parte da loja.
 * O preço é configurável no painel da plataforma; enquanto estiver vazio,
 * a página mostra "valor em definição" e não cria nem cobra nada.
 */
export default async function CriarRestaurantePage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) await grantPlatformAccess(user.id);
  const { data: profileRow } = user ? await supabase.from("profiles").select("document").eq("id", user.id).maybeSingle() : { data: null };
  const needsCpf = Boolean(user) && !profileRow?.document;
  const precoCents = (await getPrecosConfigurados()).restaurante;

  return (
    <section className="py-16 sm:py-20">
      <Container className="max-w-md">
        <h1 className="text-3xl font-semibold text-ink">Criar meu restaurante</h1>
        <p className="mt-2 text-sm text-ink-soft">
          Sistema próprio para restaurante e lanchonete, separado da loja: cardápio online, carrinho, pedidos de
          comida com entrega ou retirada, banners, logo e aplicativo que o cliente baixa direto no celular.
        </p>
        {precoCents ? (
          <p className="mt-4 rounded-2xl border border-ciano/40 bg-navy-deep p-4 text-sm text-white">
            <strong className="text-ciano">1º mês {formatarReais(primeiroMesCents(precoCents))} (90% OFF)</strong>
            {" "}· depois {formatarReais(precoCents)}/mês por restaurante.
          </p>
        ) : (
          <p className="mt-4 rounded-2xl border border-line bg-paper p-4 text-sm text-ink">
            O valor mensal do sistema de restaurante ainda está em definição pela Vecorion. Assim que for definido,
            a criação abre aqui — nada é cobrado antes disso.{" "}
            <Link href="/servicos/restaurante" className="font-semibold text-navy underline">Ver o sistema de restaurante</Link>.
          </p>
        )}

        {!precoCents ? null : user ? (
          <CreateStoreForm
            modo="restaurante"
            needsCpf={needsCpf}
            rootDomain={process.env.PLATFORM_ROOT_DOMAIN ?? null}
          />
        ) : (
          <div className="mt-8 flex flex-col gap-3 text-sm text-ink">
            <p>Primeiro, entre ou crie sua conta. Depois volte aqui para cadastrar o restaurante.</p>
            <Link href="/cadastro?redirecionar=/criar-restaurante" className="font-semibold text-navy underline">Criar conta</Link>
            <Link href="/login?redirecionar=/criar-restaurante" className="font-semibold text-navy underline">Já tenho conta — entrar</Link>
          </div>
        )}
      </Container>
    </section>
  );
}
