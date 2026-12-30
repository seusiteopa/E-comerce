import type { Metadata } from "next";
import AdminSidebar from "@/components/admin/AdminSidebar";
import AdminMobileNav from "@/components/admin/AdminMobileNav";
import CobrancaAbertaAviso from "@/components/admin/CobrancaAbertaAviso";
import { StoreBaseProvider } from "@/components/store/StoreLink";
import { storeBasePath } from "@/lib/store/base-path";
import { redirect } from "next/navigation";
import { requireAdminProfile, ForbiddenError, UnauthorizedError } from "@/lib/auth";
import { requirePlatformAdmin } from "@/lib/platform";
import { getCurrentStore } from "@/lib/store/current";

// Painel dentro do app do sistema Vecorion (Etapa 5): mesmo manifest da
// área do cliente. A loja pública tem o manifest dela (modelo/app assinado).
export const metadata: Metadata = {
  title: "Vecorion Admin",
  manifest: "/pwa/sistema.webmanifest",
  appleWebApp: { capable: true, title: "Vecorion", statusBarStyle: "black-translucent" },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  try {
    await requireAdminProfile({ allowUnpaid: true });
  } catch (err) {
    if (err instanceof UnauthorizedError) redirect(`/login?redirecionar=${encodeURIComponent(`${await storeBasePath()}/admin`)}`);
    if (err instanceof ForbiddenError) redirect("/");
    throw err;
  }
  const base = await storeBasePath();
  const isPlatformAdmin = await requirePlatformAdmin().then(() => true, () => false);
  const storeType = await getCurrentStore().then((s) => s.store_type, () => undefined);

  return (
    <StoreBaseProvider value={base}>
      <div className="flex min-h-screen w-full min-w-0">
        <AdminSidebar isPlatformAdmin={isPlatformAdmin} storeType={storeType} />
        {/* min-w-0: sem isso o item flex nao encolhe abaixo da largura minima do conteudo (nome de produto truncado/tabela) e a tela fica cortada no celular. */}
        <div className="min-w-0 flex-1">
          <AdminMobileNav isPlatformAdmin={isPlatformAdmin} storeType={storeType} />
          <CobrancaAbertaAviso />
          {children}
        </div>
      </div>
    </StoreBaseProvider>
  );
}
