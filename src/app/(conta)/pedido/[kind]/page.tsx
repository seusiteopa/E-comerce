import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Container from "@/components/ui/Container";
import ProjectBriefForm from "@/components/conta/ProjectBriefForm";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PROJECT_KINDS, PROJECT_LABEL, type ProjectKind } from "@/lib/projetos/formularios";

export const metadata: Metadata = { title: "Briefing — Vecorion" };

const TEXTO: Record<ProjectKind, string> = {
  site: "Conte sobre a sua empresa e o que o site precisa ter.",
  imagens: "Conte o que as imagens precisam comunicar e onde serão usadas.",
  videos: "Conte o que o vídeo precisa mostrar e onde será publicado.",
};

export default async function BriefingPage({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (!PROJECT_KINDS.includes(kind as ProjectKind)) notFound();
  const k = kind as ProjectKind;
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const back = encodeURIComponent(`/pedido/${k}`);

  return (
    <section className="py-12 sm:py-16">
      <Container className="max-w-2xl">
        <Link href={k === "site" ? "/pedido" : "/pedido/criativos"} className="text-sm font-semibold text-navy hover:underline">← Voltar</Link>
        <h1 className="mt-4 text-3xl font-semibold text-ink">Briefing: {PROJECT_LABEL[k]}</h1>
        <p className="mt-2 text-sm text-ink-soft">{TEXTO[k]} O briefing fica salvo na sua conta e você pode atualizá-lo quando quiser.</p>
        {user ? (
          <div className="mt-8"><ProjectBriefForm kind={k} mode="create" /></div>
        ) : (
          <div className="mt-8 flex flex-col gap-4 rounded-2xl border border-line bg-surface p-6">
            <p className="text-sm text-ink">Para enviar o briefing e acompanhar a produção, entre na sua conta ou crie uma. É rápido.</p>
            <Link href={`/login?redirecionar=${back}`} className="rounded-full bg-navy px-5 py-3 text-center text-sm font-semibold text-white hover:opacity-90">Entrar</Link>
            <Link href={`/cadastro?redirecionar=${back}`} className="rounded-full border border-line px-5 py-3 text-center text-sm font-semibold text-ink hover:bg-paper">Criar minha conta</Link>
            <p className="text-xs text-ink-soft">Depois de entrar ou criar a conta, você volta automaticamente para este briefing.</p>
          </div>
        )}
      </Container>
    </section>
  );
}
