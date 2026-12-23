"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Store, User, Globe, ImageIcon, Video, ShoppingBag, Shield, Share2, Megaphone, Bot, GraduationCap, CreditCard, BarChart3, Smartphone, Users } from "lucide-react";

// Área do cliente completa (Etapa 4): Lojas, Sites, Cursos, Imagens,
// Vídeos, Redes Sociais, Anúncios, Robô, Compras/Downloads, Assinaturas
// e Dados (Analytics) — tudo que a Vecorion guarda do cliente.
const base = [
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
    <nav aria-label="Navegação da conta" className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0">
      {items.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex shrink-0 items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors lg:shrink ${
              active ? "bg-navy text-white shadow-sm" : "text-ink-soft hover:bg-paper hover:text-ink"
            }`}
          >
            <Icon size={17} aria-hidden="true" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
