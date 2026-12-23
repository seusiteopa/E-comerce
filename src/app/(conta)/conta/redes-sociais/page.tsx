import type { Metadata } from "next";
import MeusPedidosServico from "@/components/conta/MeusPedidosServico";
import AutorizacaoPassoAPasso from "@/components/conta/AutorizacaoPassoAPasso";

export const metadata: Metadata = { title: "Minhas redes sociais", robots: { index: false, follow: false } };

export default function ContaServicoPage() {
  return (
    <div className="flex flex-col gap-5">
      <MeusPedidosServico kind="redes-sociais" />
      <AutorizacaoPassoAPasso tipo="redes-sociais" />
    </div>
  );
}
