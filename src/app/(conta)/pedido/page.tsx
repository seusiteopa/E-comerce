import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Bot, Globe, GraduationCap, ImageIcon, Megaphone, Share2, Store } from "lucide-react";
import Container from "@/components/ui/Container";
import { PROJECT_KINDS, type ProjectKind } from "@/lib/projetos/formularios";

export const metadata: Metadata = { title: "O que você quer criar? — Vecorion" };

const OPCOES = [
  { href: "/servicos/loja-virtual", titulo: "Loja virtual", texto: "Loja completa com catálogo, Pix e painel de gestão. R$ 89,90/mês, 1º mês R$ 8,99 (90% OFF).", icon: Store },
  { href: "/servicos/site", titulo: "Site personalizado", texto: "Site sob medida com as páginas, o visual e os textos da sua empresa. R$ 29,90/mês, 1º mês R$ 2,99 (90% OFF).", icon: Globe },
  { href: "/servicos/imagens-videos", titulo: "Imagens e vídeos", texto: "Pacote fechado conforme o briefing, sem mensalidade, para redes sociais, anúncios e campanhas.", icon: ImageIcon },
  { href: "/servicos/redes-sociais", titulo: "Redes sociais", texto: "30 Stories, 16 posts e 12 Reels/mês (também como Shorts), em lote e agendados. R$ 49,90/mês, 1º mês R$ 4,99 (90% OFF).", icon: Share2 },
  { href: "/servicos/gestao-anuncios", titulo: "Gestão de anúncios", texto: "Google, Facebook e Instagram gerenciados pela Vecorion: 20% do investimento em mídia, 90% OFF na taxa do 1º mês.", icon: Megaphone },
  { href: "/servicos/robo", titulo: "Robô Instagram + WhatsApp", texto: "Comentário dispara direct e o WhatsApp responde sozinho, com anti-spam. Valor a definir — briefing sem cobrança.", icon: Bot },
  { href: "/servicos/curso", titulo: "Curso online", texto: "Aulas e módulos dentro do sistema, vendidos pela sua loja. Valor a definir — briefing sem cobrança.", icon: GraduationCap },
];

export default async function PedidoPage({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  const { tipo } = await searchParams;
  // Endereços antigos (/pedido?tipo=site) continuam funcionando e levam ao briefing certo.
  if (tipo && PROJECT_KINDS.includes(tipo as ProjectKind)) redirect(`/pedido/${tipo}`);

  return (
    <section className="py-16 sm:py-20">
      <Container className="max-w-3xl">
        <p className="font-mono-label text-xs uppercase text-navy">Novo pedido</p>
        <h1 className="mt-2 text-3xl font-semibold text-ink">O que você quer criar?</h1>
        <p className="mt-2 text-sm text-ink-soft">Escolha o serviço para ver preço e detalhes. Cada um tem um briefing próprio, com as perguntas certas.</p>
        <div className="mt-8 grid gap-4">
          {OPCOES.map((o) => {
            const Icon = o.icon;
            return (
              <Link key={o.href} href={o.href} className="flex items-start gap-4 rounded-2xl border border-line bg-surface p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-navy/40 hover:shadow-md">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-navy text-white"><Icon size={22} aria-hidden="true" /></span>
                <span>
                  <span className="block text-lg font-semibold text-ink">{o.titulo}</span>
                  <span className="mt-1 block text-sm text-ink-soft">{o.texto}</span>
                </span>
              </Link>
            );
          })}
        </div>
      </Container>
    </section>
  );
}
