import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/ui/Container";
import ResetPasswordForm from "@/components/conta/ResetPasswordForm";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Criar nova senha", robots: { index: false, follow: false } };

export default async function RedefinirSenhaPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  return (
    <section className="py-16 sm:py-20">
      <Container className="max-w-sm">
        <h1 className="text-3xl font-semibold text-ink">Criar nova senha</h1>
        {user ? (
          <ResetPasswordForm />
        ) : (
          <div className="mt-8 flex flex-col gap-3 text-sm text-ink">
            <p>O link expirou ou já foi usado. Peça um novo e-mail de redefinição.</p>
            <Link href="/esqueci-senha" className="font-semibold text-navy hover:underline">Pedir novo link</Link>
          </div>
        )}
      </Container>
    </section>
  );
}
