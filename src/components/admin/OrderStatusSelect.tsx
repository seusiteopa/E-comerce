"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateOrderStatusAction } from "@/actions/admin/pedidos";
import { autoPrintOrder } from "@/lib/print/auto";

const statusOptions = [
  { value: "aguardando_pagamento", label: "Aguardando pagamento" },
  { value: "pago", label: "Pago" },
  { value: "em_separacao", label: "Em separação" },
  { value: "enviado", label: "Enviado" },
  { value: "entregue", label: "Entregue" },
  { value: "cancelado", label: "Cancelado" },
];

export default function OrderStatusSelect({ orderId, currentStatus }: { orderId: string; currentStatus: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <select
      value={currentStatus}
      disabled={isPending}
      onChange={(e) => {
        const status = e.target.value;
        startTransition(async () => {
          await updateOrderStatusAction({ orderId, status });
          // Confirmou o pedido: se a impressão automática estiver ligada,
          // saem as vias COZINHA + MOTOBOY (uma vez por pedido).
          if (status === "pago" || status === "em_separacao") {
            await autoPrintOrder(orderId).catch(() => undefined);
          }
          router.refresh();
        });
      }}
      className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink outline-none focus:border-navy"
    >
      {statusOptions.map((opt) => (
        <option key={opt.value} value={opt.value}>{opt.label}</option>
      ))}
    </select>
  );
}
