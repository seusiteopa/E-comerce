import type { Metadata } from "next";
import { Suspense } from "react";
import Container from "@/components/ui/Container";
import CadastroForm from "@/components/conta/CadastroForm";

export const metadata: Metadata = {
  title: "Criar conta",
  description: "Crie sua conta Vecorion: lojas, sites, cursos, imagens, vídeos, compras, downloads e assinaturas em um só lugar.",
};

export default function CadastroPage() {
  return (
    <section className="dark-tech py-16 sm:py-20">
      <Container className="max-w-md">
        <p className="font-mono-label text-xs uppercase text-ciano">Vecorion</p>
        <h1 className="mt-2 text-3xl font-semibold">Criar conta</h1>
        <p className="mt-2 text-sm leading-relaxed text-white/75">
          Sua conta guarda lojas, sites, cursos, imagens, vídeos, compras, downloads, assinaturas e dados — e você
          volta automaticamente para a página de onde veio.
        </p>
        <div className="animate-fade-slide glow-ciano mt-8 rounded-3xl bg-surface p-6 text-ink shadow-xl">
          <Suspense fallback={null}>
            <CadastroForm />
          </Suspense>
        </div>
      </Container>
    </section>
  );
}
