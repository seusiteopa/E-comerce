"use client";

import StoreLink from "@/components/store/StoreLink";
import Image from "next/image";
import { Search, User } from "lucide-react";
import Container from "@/components/ui/Container";
import MobileMenu from "@/components/layout/MobileMenu";
import CartIndicator from "@/components/layout/CartIndicator";
import { mainNav, siteConfig } from "@/data/site";

export default function Header({
  logoUrl,
  siteName,
  user,
  contexto = "loja",
}: {
  logoUrl?: string;
  siteName?: string;
  user?: { firstName: string } | null;
  /** "loja": conta do comprador desta loja. "sistema": conta da Vecorion. */
  contexto?: "loja" | "sistema";
}) {
  const contaHref = contexto === "loja" ? "/minha-conta" : "/conta";
  const entrarHref = contexto === "loja" ? "/entrar" : "/login";
  const resolvedName = siteName?.trim() || siteConfig.storeName;

  return (
    <header className="border-b border-line bg-surface/95 shadow-sm backdrop-blur">
      <Container className="relative flex h-16 min-w-0 items-center justify-between gap-2 sm:gap-4">
        <StoreLink href="/" className="flex min-w-0 items-center gap-2 sm:gap-3">
          {logoUrl ? (
            <Image src={logoUrl} alt={resolvedName} width={64} height={36} priority className="h-9 w-auto shrink-0 object-contain" />
          ) : (
            <Image src="/brand/vecorion-icone-navy-transparente.png" alt={resolvedName} width={64} height={36} priority className="h-9 w-auto shrink-0" />
          )}
          <span className="h-4 w-px shrink-0 bg-line" aria-hidden="true" />
          <span className="min-w-0 truncate text-sm font-medium text-ink-soft">{resolvedName}</span>
        </StoreLink>

        <form action="/busca" className="hidden max-w-md flex-1 items-center gap-2 rounded-full border border-line px-4 py-2 lg:flex">
          <Search size={16} className="text-ink-soft shrink-0" aria-hidden="true" />
          <input
            type="search"
            name="q"
            placeholder="Buscar produtos..."
            aria-label="Buscar na loja"
            className="w-full bg-transparent text-sm outline-none"
          />
        </form>

        <nav aria-label="Navegação principal" className="hidden lg:block">
          <ul className="flex items-center gap-6">
            {mainNav.map((item) => (
              <li key={item.href}>
                <StoreLink href={item.href} className="relative text-sm font-medium text-ink-soft transition-colors after:absolute after:-bottom-1 after:left-0 after:h-0.5 after:w-0 after:bg-farol after:transition-all after:duration-300 hover:text-navy hover:after:w-full">
                  {item.label}
                </StoreLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex shrink-0 items-center gap-1">
          {user ? (
            <StoreLink href={contaHref} aria-label={`Minha conta, ${user.firstName}`} className="flex h-10 items-center gap-2 rounded-full px-2 hover:bg-paper">
              <User size={20} className="text-ink" aria-hidden="true" />
              <span className="hidden max-w-[7rem] truncate text-sm font-medium text-ink sm:inline">{user.firstName}</span>
            </StoreLink>
          ) : (
            <StoreLink href={entrarHref} aria-label="Entrar na conta" className="flex h-10 items-center gap-2 rounded-full px-2 hover:bg-paper">
              <User size={20} className="text-ink" aria-hidden="true" />
              <span className="hidden text-sm font-medium text-ink sm:inline">Entrar</span>
            </StoreLink>
          )}
          <CartIndicator />
          <MobileMenu contexto={contexto} />
        </div>
      </Container>
      <span className="sr-only">{resolvedName}</span>
    </header>
  );
}
