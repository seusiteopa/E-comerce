import Container from "@/components/ui/Container";
import { formatarReais } from "@/data/servicos";
import type { RestauranteConfig } from "@/lib/store/restaurante";

/** Faixa de informações do restaurante no cardápio: entrega/retirada, preparo, mínimo, taxa e região. */
export default function RestauranteInfo({ config }: { config: RestauranteConfig }) {
  const itens: string[] = [];
  if (config.entrega && config.retirada) itens.push("Entrega e retirada no local");
  else if (config.entrega) itens.push("Somente entrega");
  else if (config.retirada) itens.push("Somente retirada no local");
  if (config.tempoPreparoMin !== null) itens.push(`Preparo médio: ${config.tempoPreparoMin} min`);
  if (config.pedidoMinimoCents !== null && config.pedidoMinimoCents > 0)
    itens.push(`Pedido mínimo: ${formatarReais(config.pedidoMinimoCents)}`);
  if (config.entrega && config.taxaEntregaCents !== null)
    itens.push(config.taxaEntregaCents === 0 ? "Entrega grátis" : `Taxa de entrega: ${formatarReais(config.taxaEntregaCents)}`);
  if (config.regiao) itens.push(`Atendemos: ${config.regiao}`);
  if (config.endereco) itens.push(config.endereco);
  if (itens.length === 0) return null;

  return (
    <Container className="pt-6">
      <p className="rounded-2xl border border-line bg-surface p-4 text-sm text-ink">
        <strong className="font-semibold">Cardápio</strong>
        <span className="text-ink-soft"> · {itens.join(" · ")}</span>
      </p>
    </Container>
  );
}
