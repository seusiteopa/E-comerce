"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { BarChart3, ClipboardList, CreditCard, Globe, Home, ImageIcon, LayoutDashboard, Share2, ShoppingBag, Store, Users, Video } from "lucide-react";

const ITEMS = [
  { href: "/plataforma", label: "Resumo", icon: LayoutDashboard },
  { href: "/plataforma/clientes", label: "Clientes", icon: Users },
  { href: "/plataforma/cobrancas", label: "Cobranças e assinaturas", icon: CreditCard },
  { href: "/plataforma/dados", label: "Visitas e vendas", icon: BarChart3 },
  { href: "/plataforma/briefings", label: "Pedidos de serviços", icon: ClipboardList },
  { href: "/plataforma/pedidos", label: "Pedidos das lojas", icon: ShoppingBag },
  { href: "/plataforma/briefings?tipo=loja", label: "Pedidos de lojas", icon: Store },
  { href: "/plataforma/briefings?tipo=site", label: "Pedidos de sites", icon: Globe },
  { href: "/plataforma/briefings?tipo=videos", label: "Pedidos de vídeos", icon: Video },
  { href: "/plataforma/briefings?tipo=imagens", label: "Pedidos de imagens", icon: ImageIcon },
  { href: "/plataforma/parceiros", label: "Pedidos de agência", icon: Users },
  { href: "/plataforma/sites", label: "Sites", icon: Globe },
  { href: "/plataforma/parceiros", label: "Agências", icon: Users },
  { href: "/plataforma/imagem-compartilhamento", label: "Imagem de compartilhamento", icon: Share2 },
  { href: "/", label: "Página principal", icon: Home },
];

/** Menu do painel: botões grandes, com ícone, fáceis de tocar no celular. */
export default function PlataformaNav() {
  const pathname = usePathname();
  const tipo = useSearchParams().get("tipo");
  return (
    <nav aria-label="Menu da plataforma" className="flex gap-2 overflow-x-auto border-b border-line bg-paper px-4 py-3">
      {ITEMS.map((item) => {
        const Icon = item.icon;
        const [path, query] = item.href.split("?");
        const active = query
          ? pathname === path && tipo === new URLSearchParams(query).get("tipo")
          : item.href === "/plataforma"
            ? pathname === item.href
            : pathname === path || pathname.startsWith(`${path}/`);
        return (
          <Link
            key={item.label}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-[48px] shrink-0 items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold transition-colors ${active ? "border-navy bg-navy text-white shadow-sm" : "border-line bg-surface text-ink hover:border-navy/40 hover:text-navy"}`}
          >
            <Icon size={18} aria-hidden="true" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
