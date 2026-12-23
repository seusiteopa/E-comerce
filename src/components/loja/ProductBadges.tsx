import { deliveryEstimateLabel, hasFreeShipping } from "@/lib/catalog/display";
import type { Product } from "@/types";

/**
 * Selos estruturados do produto (card e página do produto):
 * eletrônico com frete embutido mostra frete grátis + prazo + 7 dias;
 * e-book mostra entrega digital imediata, sem texto de envio físico.
 */
export default function ProductBadges({
  product,
  variant = "card",
}: {
  product: Pick<Product, "type" | "freeShipping" | "categorySlug">;
  variant?: "card" | "page";
}) {
  const badges: string[] = [];
  if (product.type === "digital") {
    badges.push("Entrega digital imediata");
    if (variant === "page") badges.push("Download após o pagamento", "Sem envio físico");
  } else if (hasFreeShipping(product)) {
    badges.push("Frete grátis");
    const estimate = deliveryEstimateLabel(product);
    if (estimate) badges.push(estimate);
    if (variant === "page") badges.push("7 dias para arrependimento");
  }

  if (badges.length === 0) return null;

  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Condições de entrega">
      {badges.map((badge) => (
        <li
          key={badge}
          className={
            variant === "page"
              ? "rounded-full bg-status-success-bg px-3 py-1 text-xs font-semibold text-status-success"
              : "rounded-full bg-status-success-bg px-2 py-0.5 text-[11px] font-semibold text-status-success"
          }
        >
          {badge}
        </li>
      ))}
    </ul>
  );
}
