"use client";

import { useRouter } from "next/navigation";
import { useCart } from "@/lib/cart-context";
import { useStoreBase, withStoreBase } from "@/components/store/StoreLink";
import StoreLink from "@/components/store/StoreLink";
import type { Product } from "@/types";
import { hasFreeShipping, needsOptionChoice, singleVariation } from "@/lib/catalog/display";

/** Botões de compra direto no cartão de produto. Só pede escolha quando há variação/opção de verdade (ex.: tamanho); variação única de estoque compra direto. */
export default function QuickBuyButtons({ product }: { product: Product }) {
  const { addItem } = useCart();
  const router = useRouter();
  const base = useStoreBase();

  if (needsOptionChoice(product)) {
    return (
      <StoreLink
        href={`/produtos/${product.slug}`}
        className="mt-1 flex h-10 w-full items-center justify-center rounded-full bg-navy text-sm font-semibold text-white hover:opacity-90"
      >
        Escolher opções
      </StoreLink>
    );
  }

  const item = {
    productId: product.id,
    productSlug: product.slug,
    name: product.name,
    type: product.type,
    variationId: singleVariation(product)?.id,
    variationLabel: undefined,
    quantity: 1,
    unitPrice: product.promoPrice ?? product.price,
    image: product.images[0]?.url ?? "/placeholder-product.svg",
    freeShipping: hasFreeShipping(product),
  };

  return (
    <div className="mt-1 flex flex-col gap-2">
      <button
        type="button"
        data-analytics-clique="comprar"
        onClick={() => {
          addItem(item);
          router.push(withStoreBase(base, "/carrinho"));
        }}
        className="flex h-10 w-full items-center justify-center rounded-full bg-navy text-sm font-semibold text-white transition hover:opacity-90"
      >
        Comprar
      </button>
      <button
        type="button"
        data-analytics-clique="adicionar_carrinho"
        onClick={() => addItem(item)}
        className="flex h-8 w-full items-center justify-center rounded-full text-xs font-medium text-ink-soft underline-offset-4 hover:text-ink hover:underline"
      >
        Adicionar ao carrinho
      </button>
    </div>
  );
}
