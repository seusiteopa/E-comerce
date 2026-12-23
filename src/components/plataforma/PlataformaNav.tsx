"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { BarChart3, Bot, ClipboardList, CreditCard, Globe, GraduationCap, Home, ImageIcon, LayoutDashboard, Megaphone, Share2, Store, Trash2, Users, Video } from "lucide-react";

// Padrão pedido pelo Fabricio: "Pedidos de X" (briefings) + "X" (o que já
// existe/foi gerado), sem item duplicado e sem precisar arrastar pro lado.
const ITEMS = [
  { href: "/plataforma", label: "Resumo", icon: LayoutDashboard },
  { href: "/plataforma/clientes", label: "Clientes", icon: Users },
  { href: "/plataforma/cobrancas", label: "Cobranças e assinaturas", icon: CreditCard },
  { href: "/plataforma/dados", label: "Visitas e vendas", icon: BarChart3 },
  { href: "/plataforma/briefings", label: "Pedidos de serviços", icon: ClipboardList },
  { href: "/plataforma/briefings?tipo=loja", label: "Pedidos de lojas", icon: Store },
  { href: "/plataforma/briefings?tipo=site", label: "Pedidos de sites", icon: Globe },
  { href: "/plataforma/sites", label: "Sites", icon: Globe },
  { href: "/plataforma/briefings?tipo=imagens", label: "Pedidos de imagens", icon: ImageIcon },
  { href: "/plataforma/entregas?tipo=imagens", label: "Imagens geradas", icon: ImageIcon },
  { href: "/plataforma/briefings?tipo=videos", label: "Pedidos de vídeos", icon: Video },
  { href: "/plataforma/entregas?tipo=videos", label: "Vídeos gerados", icon: Video },
  { href: "/plataforma/briefings?tipo=redes-sociais", label: "Pedidos de redes sociais", icon: Share2 },
  { href: "/plataforma/briefings?tipo=gestao-anuncios", label: "Pedidos de anúncios", icon: Megaphone },
  { href: "/plataforma/briefings?tipo=curso", label: "Pedidos de cursos", icon: GraduationCap },
  { href: "/plataforma/entregas?tipo=curso", label: "Cursos", icon: GraduationCap },
  { href: "/plataforma/briefings?tipo=robo", label: "Pedidos de robô", icon: Bot },
  { href: "/plataforma/parceiros", label: "Agências", icon: Users },
  { href: "/plataforma/pedidos", label: "Exclusões de lojas", icon: Trash2 },
  { href: "/plataforma/imagem-compartilhamento", label: "Imagem de compartilhamento", icon: Share2 },
  { href: "/", label: "Página principal", icon: Home },
];

/** Menu do painel: grade visível na tela, botões grandes, sem arrastar pro lado. */
export default function PlataformaNav() {
  const pathname = usePathname();
  const tipo = useSearchParams().get("tipo");
  return (
    <nav aria-label="Menu da plataforma" className="grid grid-cols-2 gap-2 border-b border-line bg-paper px-4 py-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {ITEMS.map((item) => {
        const Icon = item.icon;
        const [path, query] = item.href.split("?");
        const active = query
          ? pathname === path && tipo === new URLSearchParams(query).get("tipo")
          : item.href === "/plataforma"
            ? pathname === item.href
            : item.href === "/plataforma/briefings"
              ? pathname === path && !tipo
              : pathname === path || pathname.startsWith(`${path}/`);
        return (
          <Link
            key={item.label}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-[52px] items-center gap-2 rounded-2xl border px-3 py-3 text-sm font-semibold leading-tight transition-colors ${active ? "border-navy bg-navy text-white shadow-sm" : "border-line bg-surface text-ink hover:border-navy/40 hover:text-navy"}`}
          >
            <Icon size={18} aria-hidden="true" className="shrink-0" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
