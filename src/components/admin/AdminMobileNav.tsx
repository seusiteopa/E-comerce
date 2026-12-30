"use client";

import { useState } from "react";
import StoreLink from "@/components/store/StoreLink";
import Image from "next/image";
import { usePathname } from "next/navigation";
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
  Menu,
  X,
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

export default function AdminMobileNav({ isPlatformAdmin = false, storeType }: { isPlatformAdmin?: boolean; storeType?: string }) {
  const navItems = navItemsPara(storeType);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  return (
    <div className="border-b border-line bg-surface lg:hidden">
      <div className="flex h-14 items-center justify-between px-4">
        <StoreLink href="/admin" onClick={() => setOpen(false)} className="flex items-center gap-2">
          <Image
            src="/brand/vecorion-icone-navy-transparente.png"
            alt="Vecorion"
            width={32}
            height={17}
            className="h-4 w-auto"
          />
          <span className="text-sm font-semibold text-ink">Painel Admin</span>
        </StoreLink>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Fechar menu" : "Abrir menu"}
          aria-expanded={open}
          className="rounded-lg p-2 text-ink hover:bg-paper"
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {open && (
        <nav aria-label="Navegação do painel administrativo" className="flex flex-col gap-1 border-t border-line p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <StoreLink
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active ? "bg-navy/10 text-navy" : "text-ink-soft hover:bg-paper hover:text-ink"
                }`}
              >
                <Icon size={17} aria-hidden="true" />
                {item.label}
              </StoreLink>
            );
          })}
          <StoreLink
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className="mt-2 flex items-center gap-3 rounded-lg border-t border-line px-3 pt-4 text-sm font-medium text-ink-soft hover:text-ink"
          >
            Ver loja
          </StoreLink>
          {isPlatformAdmin && (
            <>
              <a
                href="/plataforma"
                className="mt-2 flex items-center gap-3 rounded-lg border-t border-line px-3 pt-4 text-sm font-medium text-navy"
              >
                <Shield size={17} aria-hidden="true" />
                Painel da plataforma
              </a>
              <a
                href="/lojas/vecorion"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 flex items-center gap-3 rounded-lg border-t border-line px-3 pt-4 text-sm font-medium text-ink-soft hover:text-ink"
              >
                Loja da Vecorion
              </a>
            </>
          )}
          <form action={logoutAction}>
            <button
              type="submit"
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-ink-soft hover:text-ink"
            >
              <LogOut size={17} aria-hidden="true" />
              Sair da conta
            </button>
          </form>
        </nav>
      )}
    </div>
  );
}
