"use client";

import { useState, useTransition } from "react";
import { GripVertical } from "lucide-react";
import { reorderProductsAction } from "@/actions/admin/reordenar";

export interface OrderableProduct {
  id: string;
  name: string;
  type: string;
  featured: boolean;
  imageUrl?: string;
}

/**
 * Arrastar para reordenar os produtos da vitrine/destaques.
 * Botões ↑ ↓ fazem o mesmo no celular/teclado. Salva ao soltar/mover.
 */
export default function ProductOrderList({ products: initial }: { products: OrderableProduct[] }) {
  const [products, setProducts] = useState(initial);
  const [dragId, setDragId] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function save(next: OrderableProduct[]) {
    setProducts(next);
    setStatus("Salvando ordem...");
    startTransition(async () => {
      const result = await reorderProductsAction(next.map((p) => p.id));
      setStatus(result.success ? "Ordem salva — é a ordem exibida na loja." : result.error);
    });
  }

  function move(id: string, direction: -1 | 1) {
    const index = products.findIndex((p) => p.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= products.length) return;
    const next = [...products];
    [next[index], next[target]] = [next[target], next[index]];
    save(next);
  }

  function dropOn(targetId: string) {
    if (!dragId || dragId === targetId) return;
    const from = products.findIndex((p) => p.id === dragId);
    const to = products.findIndex((p) => p.id === targetId);
    if (from < 0 || to < 0) return;
    const next = [...products];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setDragId(null);
    save(next);
  }

  if (products.length === 0) return null;

  return (
    <section className="mb-8 min-w-0 max-w-full rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <h2 className="text-base font-semibold text-ink">Ordem da vitrine</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Arraste os produtos (ou use as setas) para definir a ordem dos destaques e da vitrine. A ordem salva aqui é a
        ordem exibida na loja.
      </p>
      <ul className="mt-4 flex min-w-0 flex-col gap-2">
        {products.map((product, index) => (
          <li
            key={product.id}
            draggable
            onDragStart={() => setDragId(product.id)}
            onDragEnd={() => setDragId(null)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => dropOn(product.id)}
            className={`flex min-w-0 items-center gap-2 rounded-xl sm:gap-3 border border-line bg-paper px-3 py-2 transition ${
              dragId === product.id ? "opacity-50" : ""
            }`}
          >
            <GripVertical size={16} className="shrink-0 cursor-grab text-ink-soft" aria-hidden="true" />
            <span className="w-6 shrink-0 text-center text-xs font-semibold text-ink-soft">{index + 1}</span>
            {product.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={product.imageUrl} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" />
            )}
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
              {product.name}
              {product.featured && <span className="ml-2 text-xs font-semibold text-navy">destaque</span>}
            </span>
            <span className="flex shrink-0 gap-1">
              <button
                type="button"
                onClick={() => move(product.id, -1)}
                disabled={index === 0 || isPending}
                aria-label={`Subir ${product.name}`}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink disabled:opacity-40"
              >
                ↑
              </button>
              <button
                type="button"
                onClick={() => move(product.id, 1)}
                disabled={index === products.length - 1 || isPending}
                aria-label={`Descer ${product.name}`}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink disabled:opacity-40"
              >
                ↓
              </button>
            </span>
          </li>
        ))}
      </ul>
      {status && (
        <p role="status" className="mt-3 text-sm text-ink-soft">
          {status}
        </p>
      )}
    </section>
  );
}
