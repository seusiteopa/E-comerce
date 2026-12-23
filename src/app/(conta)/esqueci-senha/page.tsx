import type { Metadata } from "next";
import Container from "@/components/ui/Container";
import ForgotPasswordForm from "@/components/conta/ForgotPasswordForm";

export const metadata: Metadata = { title: "Esqueci minha senha" };

export default function EsqueciSenhaPage() {
  return (
    <section className="py-16 sm:py-20">
      <Container className="max-w-sm">
        <h1 className="text-3xl font-semibold text-ink">Esqueci minha senha</h1>
        <ForgotPasswordForm />
      </Container>
    </section>
  );
}
