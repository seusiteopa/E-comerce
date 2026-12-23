"use client";

import { couponStillApplies } from "@/lib/checkout/totals";

import {createContext, useContext, useEffect, useMemo, useState, ReactNode} from "react";

const CART_STORAGE_KEY = "vecorion-carrinho-v1";
import { CartItem } from "@/types";

interface AppliedCoupon {
  code: string;
  discountAmount: number;
}

interface CartContextValue {
  items: CartItem[];
  addItem: (item: CartItem) => void;
  removeItem: (productSlug: string, variationId?: string, optionIds?: string[]) => void;
  updateQuantity: (productSlug: string, quantity: number, variationId?: string, optionIds?: string[]) => void;
  clearCart: () => void;
  subtotal: number;
  itemCount: number;
  coupon: AppliedCoupon | null;
  applyCoupon: (coupon: AppliedCoupon) => void;
  removeCoupon: () => void;
  lastAddedItem: { name: string; at: number } | null;
  /** Carrinho salvo já foi restaurado do navegador (evita tratar como vazio no 1º render). */
  restored: boolean;
}

const CartContext = createContext<CartContextValue | null>(null);

/**
 * Estado de carrinho vive em memória no navegador (React Context), sem
 * persistência em banco nesta etapa — front-end only, conforme escopo da
 * Etapa 8. A Etapa 9 pode manter esta mesma interface e trocar a
 * implementação interna para sincronizar com o backend, sem alterar quem
 * consome o contexto.
 *
 * O cupom aplicado também vive só aqui — é revalidado de verdade no
 * servidor no momento de criar o pedido (fonte de verdade nunca é o
 * cliente).
 */
export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [coupon, setCoupon] = useState<AppliedCoupon | null>(null);
  const [couponSubtotal, setCouponSubtotal] = useState<number | null>(null);
  const [lastAddedItem, setLastAddedItem] = useState<{ name: string; at: number } | null>(null);
  const [restored, setRestored] = useState(false);

  // Restaura o carrinho salvo no navegador (ex.: quando a pessoa sai e volta para o site).
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(CART_STORAGE_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as { items?: CartItem[]; coupon?: AppliedCoupon | null };
          if (Array.isArray(saved.items)) setItems(saved.items);
          if (saved.coupon) {
            setCoupon(saved.coupon);
            setCouponSubtotal(((saved.items ?? []) as CartItem[]).reduce((sum, i) => sum + i.unitPrice * i.quantity, 0));
          }
        }
      } catch {
        // Dados corrompidos: começa com carrinho vazio.
      }
      setRestored(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  // Salva a cada mudança (só depois de restaurar, para não apagar o carrinho salvo).
  useEffect(() => {
    if (!restored) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({ items, coupon }));
    } catch {
      // Armazenamento indisponível (modo privado): o carrinho continua na sessão.
    }
  }, [items, coupon, restored]);

  function addItem(newItem: CartItem) {
    // Produto digital é sempre 1 unidade (ex.: e-book): não soma quantidade ao adicionar de novo.
    const isDigital = newItem.type === "digital";
    setItems((prev) => {
      const existing = prev.find(
        (i) => i.productSlug === newItem.productSlug && i.variationId === newItem.variationId && (i.optionIds ?? []).join(",") === (newItem.optionIds ?? []).join(",")
      );
      if (existing) {
        return prev.map((i) =>
          i === existing
            ? { ...i, quantity: isDigital ? 1 : i.quantity + newItem.quantity }
            : i
        );
      }
      return [...prev, isDigital ? { ...newItem, quantity: 1 } : newItem];
    });
    setLastAddedItem({ name: newItem.name, at: Date.now() });
  }

  const sameLine = (i: CartItem, productSlug: string, variationId?: string, optionIds?: string[]) =>
    i.productSlug === productSlug && i.variationId === variationId && (i.optionIds ?? []).join(",") === (optionIds ?? []).join(",");

  function removeItem(productSlug: string, variationId?: string, optionIds?: string[]) {
    setItems((prev) => prev.filter((i) => !sameLine(i, productSlug, variationId, optionIds)));
  }

  function updateQuantity(productSlug: string, quantity: number, variationId?: string, optionIds?: string[]) {
    setItems((prev) =>
      prev.map((i) =>
        sameLine(i, productSlug, variationId, optionIds)
          ? { ...i, quantity: Math.max(1, quantity) }
          : i
      )
    );
  }

  function clearCart() {
    try {
      window.localStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      // ignora
    }
    setItems([]);
    setCoupon(null);
  }

  function applyCoupon(newCoupon: AppliedCoupon) {
    setCouponSubtotal(items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0));
    setCoupon(newCoupon);
  }

  function removeCoupon() {
    setCoupon(null);
  }

  const subtotal = useMemo(
    () => items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0),
    [items]
  );
  const itemCount = useMemo(() => items.reduce((sum, i) => sum + i.quantity, 0), [items]);
  // Cupom só vale para o subtotal em que foi aplicado; se os produtos mudarem, ele deixa de valer.
  const activeCoupon = coupon && couponStillApplies(couponSubtotal, subtotal) ? coupon : null;

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        removeItem,
        updateQuantity,
        clearCart,
        subtotal,
        itemCount,
        coupon: activeCoupon,
        applyCoupon,
        removeCoupon,
        lastAddedItem,
        restored,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart precisa estar dentro de um CartProvider");
  return ctx;
}
