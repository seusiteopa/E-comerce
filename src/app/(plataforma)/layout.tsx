import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requirePlatformPage } from "@/lib/platform";
import PlataformaAlertas from "@/components/plataforma/PlataformaAlertas";
import PlataformaNav from "@/components/plataforma/PlataformaNav";

// Painel da plataforma = app do sistema Vecorion (mesmo manifest da conta).
export const metadata: Metadata = {
  manifest: "/pwa/sistema.webmanifest",
  appleWebApp: { capable: true, title: "Vecorion", statusBarStyle: "black-translucent" },
};

/** Segunda camada de proteção: nada da plataforma é mostrado a quem não for o dono. */
export default async function PlataformaLayout({ children }: { children: React.ReactNode }) {
  await requirePlatformPage();
  return (
    <>
      <header className="flex items-center gap-3 border-b border-line bg-surface px-4 py-3">
        <Link href="/conta" className="text-sm font-semibold text-navy hover:underline">← Voltar</Link>
        <Link href="/" className="text-sm font-semibold text-navy hover:underline">Página principal</Link>
        <span className="ml-auto text-sm font-bold text-ink">Painel da plataforma</span>
      </header>
      <Suspense fallback={null}><PlataformaNav /></Suspense>
      <PlataformaAlertas />
      <main id="conteudo-principal">{children}</main>
    </>
  );
}
