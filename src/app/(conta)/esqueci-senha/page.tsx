import type { Metadata } from "next";
import Container from "@/components/ui/Container";
import ForgotPasswordForm from "@/components/conta/ForgotPasswordForm";

export const metadata: Metadata = { title: "Esqueci minha senha", description: "Recupere o acesso à sua conta Vecorion por e-mail." };

export default function EsqueciSenhaPage() {
  return (
    <section className="dark-tech py-16 sm:py-20">
      <Container className="max-w-md">
        <p className="font-mono-label text-xs uppercase text-ciano">Vecorion</p>
        <h1 className="mt-2 text-3xl font-semibold">Esqueci minha senha</h1>
        <p className="mt-2 text-sm leading-relaxed text-white/75">
          Informe o e-mail da conta e enviamos o link para criar uma nova senha.
        </p>
        <div className="animate-fade-slide glow-ciano mt-8 rounded-3xl bg-surface p-6 text-ink shadow-xl">
          <ForgotPasswordForm />
        </div>
      </Container>
    </section>
  );
}
