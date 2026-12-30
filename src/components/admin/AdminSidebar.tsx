"use client"

import StoreLink from "@/components/store/StoreLink";
import AdminNavItem from "@/components/admin/AdminNavItem";
import Image from "next/image";
import {
  LayoutDashboard,
  Package,
  FolderTree,
  ShoppingBag,
  Users,
  Ticket,
  Image as ImageIcon,
  Settings,
  Store,
  CreditCard,
  Receipt,
  LogOut, Megaphone, History, Star, Clock, LayoutGrid, Shield } from "lucide-react";
import { logoutAction } from "@/actions/auth";

function navItemsPara(storeType?: string) {
  const restaurante = storeType === "restaurante";
  return [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/loja", label: restaurante ? "Meu restaurante" : "Minha loja", icon: LayoutGrid },
  { href: "/admin/produtos", label: restaurante ? "Cardápio" : "Produtos", icon: Package },
  { href: "/admin/categorias", label: restaurante ? "Categorias do cardápio" : "Categorias", icon: FolderTree },
  { href: "/admin/balcao", label: "Pedido de balcão", icon: Receipt },
  { href: "/admin/pedidos", label: restaurante ? "Pedidos de comida" : "Pedidos", icon: ShoppingBag },
  { href: "/admin/historico", label: "Histórico", icon: History },
  { href: "/admin/destaque", label: "Destaque", icon: Star },
  { href: "/admin/horario", label: "Horário", icon: Clock },
  { href: "/admin/clientes", label: "Clientes", icon: Users },
  { href: "/admin/cupons", label: "Cupons", icon: Ticket },
  { href: "/admin/banners", label: "Banners", icon: ImageIcon },
  { href: "/admin/divulgacao", label: "Divulgação", icon: Megaphone },
  { href: "/admin/indicacoes", label: "Indicações", icon: Users },
  { href: "/admin/pagamentos", label: "Pagamentos", icon: CreditCard },
  { href: "/admin/configuracoes", label: "Aparência e promoções", icon: Settings },
  ...(restaurante ? [{ href: "/admin/restaurante", label: "Entrega e região", icon: Receipt }] : []),
  { href: "/conta/lojas", label: restaurante ? "Trocar de restaurante/loja" : "Trocar de loja", icon: Store },
  ];
}

export default function AdminSidebar({ isPlatformAdmin = false, storeType }: { isPlatformAdmin?: boolean; storeType?: string }) {
  const navItems = navItemsPara(storeType);
  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r border-line bg-surface lg:flex lg:h-screen lg:sticky lg:top-0">
      <StoreLink href="/admin" className="flex h-16 items-center gap-3 border-b border-line px-6 hover:bg-paper">
        <Image src="/brand/vecorion-icone-navy-transparente.png" alt="Vecorion" width={36} height={19} className="h-5 w-auto" />
        <span className="text-sm font-semibold text-ink">Painel Admin</span>
      </StoreLink>
      <nav aria-label="Navegação do painel administrativo" className="flex flex-col gap-1 p-4">
        {navItems.map((item) => {
          return <AdminNavItem key={item.href} href={item.href} label={item.label} icon={item.icon} />;
        })}
      </nav>
      {isPlatformAdmin && (
        <>
          <a href="/plataforma" className="mx-4 mb-2 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-navy transition-colors hover:bg-paper">
            <Shield size={17} aria-hidden="true" />
            Painel da plataforma
          </a>
          <a href="/lojas/vecorion" target="_blank" rel="noopener noreferrer" className="mx-4 mb-2 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-ink-soft transition-colors hover:bg-paper hover:text-ink">
            <Store size={17} aria-hidden="true" />
            Loja da Vecorion
          </a>
        </>
      )}
      <form action={logoutAction} className="mt-auto border-t border-line p-4">
        <button
          type="submit"
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-ink-soft transition-colors hover:bg-paper hover:text-ink"
        >
          <LogOut size={17} aria-hidden="true" />
          Sair da conta
        </button>
      </form>
    </aside>
  );
}
