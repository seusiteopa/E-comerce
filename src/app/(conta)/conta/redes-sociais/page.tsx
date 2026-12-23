import type { Metadata } from "next";
import MeusPedidosServico from "@/components/conta/MeusPedidosServico";

export const metadata: Metadata = { title: "Minhas redes sociais", robots: { index: false, follow: false } };

export default function ContaServicoPage() {
  return <MeusPedidosServico kind="redes-sociais" />;
}
