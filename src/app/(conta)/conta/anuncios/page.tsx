import type { Metadata } from "next";
import MeusPedidosServico from "@/components/conta/MeusPedidosServico";
import AutorizacaoPassoAPasso from "@/components/conta/AutorizacaoPassoAPasso";

export const metadata: Metadata = { title: "Gestão de anúncios", robots: { index: false, follow: false } };

export default function ContaServicoPage() {
  return (
    <div className="flex flex-col gap-5">
      <MeusPedidosServico kind="gestao-anuncios" />
      <AutorizacaoPassoAPasso tipo="gestao-anuncios" />
    </div>
  );
}
