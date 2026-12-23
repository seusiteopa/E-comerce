import { requirePlatformPage } from "@/lib/platform";
import PlataformaAlertas from "@/components/plataforma/PlataformaAlertas";
import PlataformaNav from "@/components/plataforma/PlataformaNav";

/** Segunda camada de proteção: nada da plataforma é mostrado a quem não for o dono. */
export default async function PlataformaLayout({ children }: { children: React.ReactNode }) {
  await requirePlatformPage();
  return (
    <>
      <PlataformaNav />
      <PlataformaAlertas />
      <main id="conteudo-principal">{children}</main>
    </>
  );
}
