import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/ui/Container";
import AccountNav from "@/components/conta/AccountNav";
import { redirect } from "next/navigation";
import { requirePlatformAdmin } from "@/lib/platform";
import { requireAuthenticatedProfile } from "@/lib/auth";
import { listBuyerStores, profileHasSystemAccess } from "@/lib/store/customer";
import { buyerRedirectPath } from "@/lib/store/customer-access";

// Área do cliente = app do sistema Vecorion (instalável, tela cheia).
export const metadata: Metadata = {
  manifest: "/pwa/sistema.webmanifest",
  appleWebApp: { capable: true, title: "Vecorion", statusBarStyle: "black-translucent" },
};

export default async function ContaSectionLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireAuthenticatedProfile();
  // Trava do sistema (24/12/2026): quem é só comprador de loja não entra
  // no painel da Vecorion — volta para a conta da loja onde é cliente.
  if (!(await profileHasSystemAccess(profile.id))) {
    redirect(buyerRedirectPath(await listBuyerStores(profile.id)));
  }
  const isPlatformAdmin = await requirePlatformAdmin().then(() => true, () => false);
  const firstName = (profile.full_name ?? "").trim().split(/\s+/)[0] || "";

  return (
    <section className="py-10 sm:py-14">
      <Container>
        <Link href="/conta" className="dark-tech block overflow-hidden rounded-3xl p-6 text-white shadow-sm transition hover:shadow-lg sm:p-8">
          <p className="font-mono-label text-xs uppercase text-white/70">Minha conta</p>
          <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">{firstName ? `Olá, ${firstName}` : "Olá"}</h1>
          <p className="mt-1 text-sm text-white/80">Suas lojas, sites, cursos, imagens, vídeos, redes sociais, anúncios, robô, compras, assinaturas e dados num só lugar.</p>
        </Link>
        <div className="mt-8 grid min-w-0 gap-8 lg:grid-cols-[230px_1fr]">
          <AccountNav isPlatformAdmin={isPlatformAdmin} />
          <div className="min-w-0">{children}</div>
        </div>
      </Container>
    </section>
  );
}
