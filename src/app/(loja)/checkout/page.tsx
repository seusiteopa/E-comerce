import { Metadata } from "next";
import Container from "@/components/ui/Container";
import SectionEyebrow from "@/components/ui/SectionEyebrow";
import CheckoutFlow from "@/components/checkout/CheckoutFlow";
import StoreDeliveryNotice from "@/components/loja/StoreDeliveryNotice";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Finalizar compra" };

export default async function CheckoutPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  return (
    <section className="py-16 sm:py-20">
      <Container>
        <SectionEyebrow>Checkout</SectionEyebrow>
        <h1 className="mt-3 text-3xl font-semibold text-ink sm:text-4xl">Finalizar compra</h1>
        <div className="mt-3"><StoreDeliveryNotice /></div>

        <div className="mt-10">
          <CheckoutFlow loggedIn={Boolean(user)} />
        </div>
      </Container>
    </section>
  );
}
