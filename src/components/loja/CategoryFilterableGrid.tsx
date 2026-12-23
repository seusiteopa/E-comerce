"use client";

import { useMemo, useState } from "react";
import ProductGrid from "@/components/loja/ProductGrid";
import { splitByKind } from "@/lib/catalog/display";
import { Product } from "@/types";

interface CategoryOption {
  slug: string;
  name: string;
}

/**
 * Vitrine da loja com físicos e digitais em seções separadas (na Loja
 * Vecorion: Eletrônicos e E-books) e abas de filtro. Só categorias com
 * produto ativo aparecem — categoria vazia some da navegação.
 */
export default function CategoryFilterableGrid({
  products,
  categories,
  physicalLabel = "Produtos físicos",
  digitalLabel = "Produtos digitais",
}: {
  products: Product[];
  categories: CategoryOption[];
  physicalLabel?: string;
  digitalLabel?: string;
}) {
  const [selected, setSelected] = useState<string | null>(null);

  const availableCategories = useMemo(() => {
    const slugsWithProducts = new Set(products.map((p) => p.categorySlug));
    return categories.filter((c) => slugsWithProducts.has(c.slug));
  }, [products, categories]);

  const { physical, digital } = useMemo(() => splitByKind(products), [products]);
  const hasBothKinds = physical.length > 0 && digital.length > 0;

  const filtered = useMemo(() => {
    if (!selected) return products;
    if (selected === "__fisicos") return physical;
    if (selected === "__digitais") return digital;
    return products.filter((p) => p.categorySlug === selected);
  }, [products, physical, digital, selected]);

  const chipClass = (active: boolean) =>
    `rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
      active ? "bg-navy text-white" : "border border-line text-ink-soft hover:border-navy"
    }`;

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <h2 className="text-xl font-semibold text-ink sm:text-2xl">Todos os produtos</h2>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar produtos">
          <button type="button" onClick={() => setSelected(null)} aria-pressed={selected === null} className={chipClass(selected === null)}>
            Todos
          </button>
          {hasBothKinds && (
            <>
              <button
                type="button"
                onClick={() => setSelected("__fisicos")}
                aria-pressed={selected === "__fisicos"}
                className={chipClass(selected === "__fisicos")}
              >
                {physicalLabel}
              </button>
              <button
                type="button"
                onClick={() => setSelected("__digitais")}
                aria-pressed={selected === "__digitais"}
                className={chipClass(selected === "__digitais")}
              >
                {digitalLabel}
              </button>
            </>
          )}
          {availableCategories.map((c) => (
            <button
              key={c.slug}
              type="button"
              onClick={() => setSelected(c.slug)}
              aria-pressed={selected === c.slug}
              className={chipClass(selected === c.slug)}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {selected === null && hasBothKinds ? (
        <div className="mt-8 flex flex-col gap-12">
          <section aria-label={physicalLabel}>
            <h3 className="text-lg font-semibold text-ink">{physicalLabel}</h3>
            <p className="mt-1 text-sm text-ink-soft">Frete grátis embutido no preço · prazo de 4 a 7 semanas · 7 dias para arrependimento.</p>
            <div className="mt-5">
              <ProductGrid products={physical} />
            </div>
          </section>
          <section aria-label={digitalLabel}>
            <h3 className="text-lg font-semibold text-ink">{digitalLabel}</h3>
            <p className="mt-1 text-sm text-ink-soft">Entrega digital imediata após o pagamento, direto no seu e-mail.</p>
            <div className="mt-5">
              <ProductGrid products={digital} />
            </div>
          </section>
        </div>
      ) : (
        <div className="mt-6">
          <ProductGrid products={filtered} />
        </div>
      )}
    </>
  );
}
