"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Store, User, Globe, ImageIcon, Video, ShoppingBag, Shield, Share2, Megaphone, Bot, GraduationCap, CreditCard, BarChart3, Smartphone, Users } from "lucide-react";

// Área do cliente completa (Etapa 4): Lojas, Sites, Cursos, Imagens,
// Vídeos, Redes Sociais, Anúncios, Robô, Compras/Downloads, Assinaturas
// e Dados (Analytics) — tudo que a Vecorion guarda do cliente.
const base = [
  { href: "/conta", label: "Início", icon: Home },
  { href: "/conta/lojas", label: "Lojas", icon: Store },
  { href: "/conta/sites", label: "Sites", icon: Globe },
  { href: "/conta/cursos", label: "Cursos", icon: GraduationCap },
  { href: "/conta/imagens", label: "Imagens", icon: ImageIcon },
  { href: "/conta/videos", label: "Vídeos", icon: Video },
  { href: "/conta/redes-sociais", label: "Redes sociais", icon: Share2 },
  { href: "/conta/anuncios", label: "Anúncios", icon: Megaphone },
  { href: "/conta/robo", label: "Robô", icon: Bot },
  { href: "/conta/pedidos", label: "Compras e downloads", icon: ShoppingBag },
  { href: "/conta/apps", label: "Aplicativos", icon: Smartphone },
  { href: "/conta/assinaturas", label: "Assinaturas", icon: CreditCard },
  { href: "/conta/analytics", label: "Dados e visitas", icon: BarChart3 },
  { href: "/conta/agencia", label: "Minha agência", icon: Users },
  { href: "/conta/dados", label: "Dados da conta", icon: User },
];

export default function AccountNav({ isPlatformAdmin = false }: { isPlatformAdmin?: boolean }) {
  const pathname = usePathname();
  const items = [
    ...base,
    ...(isPlatformAdmin ? [{ href: "/plataforma", label: "Painel da plataforma", icon: Shield }] : []),
  ];

  return (
    <nav aria-label="Navegação da conta" className="grid grid-cols-2 gap-2 pb-2 lg:flex lg:flex-col lg:gap-1 lg:pb-0">
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.href === "/conta" ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-[52px] items-center gap-2 rounded-2xl border px-3 py-3 text-sm font-semibold leading-tight transition-colors lg:gap-3 lg:px-4 ${
              active ? "border-navy bg-navy text-white shadow-sm" : "border-line bg-surface text-ink hover:border-navy/40 hover:text-navy"
            }`}
          >
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${active ? "bg-white/15" : "bg-navy/10 text-navy"}`}><Icon size={18} aria-hidden="true" /></span>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
