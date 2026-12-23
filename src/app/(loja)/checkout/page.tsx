import { Metadata } from "next";
import Container from "@/components/ui/Container";
import SectionEyebrow from "@/components/ui/SectionEyebrow";
import CheckoutFlow from "@/components/checkout/CheckoutFlow";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentStore } from "@/lib/store/current";
import { storeBasePath } from "@/lib/store/base-path";

export const metadata: Metadata = { title: "Finalizar compra", robots: { index: false, follow: false } };

export default async function CheckoutPage() {
  const supabase = await createSupabaseServerClient();
  const [{ data: { user } }, store, base] = await Promise.all([
    supabase.auth.getUser(),
    getCurrentStore(),
    storeBasePath(),
  ]);
  const storeHomeHref = base || (store.is_platform_owned ? `/lojas/${store.slug}` : "/");

  return (
    <section className="py-16 sm:py-20">
      <Container>
        <SectionEyebrow>Checkout</SectionEyebrow>
        <h1 className="mt-3 text-3xl font-semibold text-ink sm:text-4xl">Finalizar compra</h1>
        <p className="mt-3 max-w-xl text-sm text-ink-soft">
          {user
            ? "Você já está na sua conta — é só confirmar a entrega e pagar."
            : "Compre sem criar conta: pedimos só os dados de entrega e o pagamento no Pix."}
        </p>

        <div className="mt-10">
          <CheckoutFlow
            loggedIn={Boolean(user)}
            storeHomeHref={storeHomeHref}
            physicalFreeShipping={store.is_platform_owned}
          />
        </div>
      </Container>
    </section>
  );
}
