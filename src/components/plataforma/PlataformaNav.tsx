"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/plataforma", label: "Resumo" },
  { href: "/plataforma/clientes", label: "Clientes" },
  { href: "/plataforma/cobrancas", label: "Cobranças e assinaturas" },
  { href: "/plataforma/dados", label: "Visitas e vendas" },
  { href: "/plataforma/briefings", label: "Pedidos de serviços" },
  { href: "/plataforma/pedidos", label: "Pedidos das lojas" },
  { href: "/plataforma/briefings?tipo=loja", label: "Pedidos de lojas" },
  { href: "/plataforma/briefings?tipo=site", label: "Pedidos de sites" },
  { href: "/plataforma/briefings?tipo=videos", label: "Pedidos de vídeos" },
  { href: "/plataforma/briefings?tipo=imagens", label: "Pedidos de imagens" },
  { href: "/plataforma/parceiros", label: "Pedidos de agência" },
  { href: "/plataforma/sites", label: "Sites" },
  { href: "/plataforma/parceiros", label: "Agências" },
  { href: "/plataforma/imagem-compartilhamento", label: "Imagem de compartilhamento" },
];

/** Menu fixo da plataforma: em qualquer tela, um toque leva às outras. */
export default function PlataformaNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Menu da plataforma" className="flex gap-2 overflow-x-auto border-b border-line bg-paper px-4 py-2">
      {ITEMS.map((item) => {
        const active = item.href === "/plataforma" ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${active ? "bg-navy text-white" : "text-ink-soft hover:bg-surface hover:text-ink"}`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
