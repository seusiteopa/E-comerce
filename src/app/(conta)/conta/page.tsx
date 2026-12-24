import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, ChevronRight, Bot, CreditCard, Globe, GraduationCap, ImageIcon, Megaphone, Share2, ShoppingBag, Smartphone, Store, Video } from "lucide-react";
import { statusAssinatura } from "@/lib/billing/assinaturas";
import { getAuthenticatedEmail, requireAuthenticatedProfile } from "@/lib/auth";
import { ehAdminPlataforma, vincularBriefsSemContaPorEmail } from "@/lib/conta/briefs";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

export const metadata: Metadata = { title: "Minha conta", robots: { index: false, follow: false } };

export default async function ContaHomePage() {
  const profile = await requireAuthenticatedProfile();
  const service = createSupabaseServiceClient();
  // Pedidos lançados com o e-mail do cliente e sem conta entram na conta dele.
  await vincularBriefsSemContaPorEmail(service, profile.id, await getAuthenticatedEmail());
  const [lojas, briefs, compras, assinaturas] = await Promise.all([
    service.from("store_members").select("store_id", { count: "exact", head: true }).eq("user_id", profile.id),
    service.from("service_briefs").select("kind").eq("user_id", profile.id),
    service.from("orders").select("id", { count: "exact", head: true }).eq("profile_id", profile.id),
    service.from("service_subscriptions").select("status, next_charge_at").eq("user_id", profile.id),
  ]);
  const today = new Date().toISOString().slice(0, 10);
  const assinaturasAtivas = (assinaturas.data ?? []).filter((a) => statusAssinatura(a, today) !== "cancelada").length;
  const assinaturasPendentes = (assinaturas.data ?? []).filter((a) =>
    ["aguardando_pagamento", "atrasada", "suspensa"].includes(statusAssinatura(a, today))
  ).length;
  const count = (kind: string) => (briefs.data ?? []).filter((b) => b.kind === kind).length;
  // Admin: o card Meus sites conta também os sites cadastrados sem conta de
  // cliente, igual à lista de /conta/sites (sem duplicar os dele).
  let totalSites = count("site");
  if (await ehAdminPlataforma(service, profile.id)) {
    const { count: todos } = await service
      .from("service_briefs")
      .select("id", { count: "exact", head: true })
      .eq("kind", "site");
    totalSites = Math.max(totalSites, todos ?? totalSites);
  }

  const cards = [
    { href: "/conta/lojas", label: "Minhas lojas", value: lojas.count ?? 0, icon: Store },
    { href: "/conta/sites", label: "Meus sites", value: totalSites, icon: Globe },
    { href: "/conta/imagens", label: "Minhas imagens", value: count("imagens"), icon: ImageIcon },
    { href: "/conta/videos", label: "Meus vídeos", value: count("videos"), icon: Video },
    { href: "/conta/redes-sociais", label: "Redes sociais", value: count("redes-sociais"), icon: Share2 },
    { href: "/conta/anuncios", label: "Anúncios", value: count("gestao-anuncios"), icon: Megaphone },
    { href: "/conta/robo", label: "Robô", value: count("robo"), icon: Bot },
    { href: "/conta/cursos", label: "Cursos", value: count("curso"), icon: GraduationCap },
    { href: "/conta/pedidos", label: "Compras e downloads", value: compras.count ?? 0, icon: ShoppingBag },
    { href: "/conta/apps", label: "Aplicativos", value: "Instalar", icon: Smartphone },
    { href: "/conta/assinaturas", label: "Assinaturas", value: assinaturasAtivas, icon: CreditCard },
    { href: "/conta/analytics", label: "Dados e visitas", value: "30 dias", icon: BarChart3 },
  ];

  return (
    <div className="flex flex-col gap-6">
      {assinaturasPendentes > 0 && (
        <Link href="/conta/assinaturas" role="alert" className="animate-fade-slide rounded-2xl border border-status-warning/50 bg-status-warning-bg p-4 text-sm font-semibold text-status-warning transition hover:-translate-y-0.5">
          Você tem {assinaturasPendentes} assinatura{assinaturasPendentes > 1 ? "s" : ""} aguardando pagamento ou em atraso. Toque para pagar/reativar.
        </Link>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link key={c.href} href={c.href} className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-navy/40 hover:shadow-md">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-navy text-white"><Icon size={22} aria-hidden="true" /></span>
              <span>
                <span className="block font-mono-label text-xs uppercase text-ink-soft">{c.label}</span>
                <span className="block text-2xl font-semibold text-ink">{c.value}</span><span className="block text-xs text-ink-soft">Toque para abrir</span>
              </span>
              <ChevronRight size={20} aria-hidden="true" className="ml-auto shrink-0 text-ink-soft" />
            </Link>
          );
        })}
      </div>
      <div className="rounded-2xl border border-line bg-surface p-6">
        <h2 className="text-base font-semibold text-ink">Precisa de algo novo?</h2>
        <p className="mt-1 text-sm text-ink-soft">Conte o que você quer e acompanhe a entrega por aqui.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/criar-loja" className="rounded-full bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">Criar uma loja</Link>
          <Link href="/servicos/site" className="rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink hover:bg-paper">Pedir um site</Link>
          <Link href="/servicos/imagens-videos" className="rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink hover:bg-paper">Pedir imagens</Link>
          <Link href="/servicos/imagens-videos" className="rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink hover:bg-paper">Pedir um vídeo</Link>
          <Link href="/servicos" className="rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink hover:bg-paper">Todos os serviços</Link>
        </div>
      </div>
    </div>
  );
}
