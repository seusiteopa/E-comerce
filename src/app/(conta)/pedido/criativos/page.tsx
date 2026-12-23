import type { Metadata } from "next";
import Link from "next/link";
import { ImageIcon, Video } from "lucide-react";
import Container from "@/components/ui/Container";

export const metadata: Metadata = { title: "Imagens e vídeos — Vecorion" };

export default function CriativosPage() {
  return (
    <section className="py-16 sm:py-20">
      <Container className="max-w-3xl">
        <Link href="/servicos/imagens-videos" className="text-sm font-semibold text-navy hover:underline">← Voltar</Link>
        <h1 className="mt-4 text-3xl font-semibold text-ink">Imagens ou vídeos?</h1>
        <p className="mt-2 text-sm text-ink-soft">São briefings separados: escolha o que você precisa agora.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <Link href="/pedido/imagens" className="rounded-2xl border border-line bg-surface p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-navy/40 hover:shadow-md">
            <ImageIcon size={26} className="text-navy" aria-hidden="true" />
            <span className="mt-3 block text-lg font-semibold text-ink">Imagens e banners</span>
            <span className="mt-1 block text-sm text-ink-soft">Posts, stories, banners e artes para a sua marca.</span>
          </Link>
          <Link href="/pedido/videos" className="rounded-2xl border border-line bg-surface p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-navy/40 hover:shadow-md">
            <Video size={26} className="text-navy" aria-hidden="true" />
            <span className="mt-3 block text-lg font-semibold text-ink">Vídeos</span>
            <span className="mt-1 block text-sm text-ink-soft">Vídeos para redes sociais, anúncios e apresentação da empresa.</span>
          </Link>
        </div>
      </Container>
    </section>
  );
}
