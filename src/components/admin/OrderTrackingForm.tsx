"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateOrderTrackingAction } from "@/actions/admin/pedidos";

/** Código de rastreio + transportadora do pedido físico (comprador vê na conta da loja). */
export default function OrderTrackingForm({
  orderId,
  trackingCode,
  carrier,
}: {
  orderId: string;
  trackingCode: string | null;
  carrier: string | null;
}) {
  const router = useRouter();
  const [code, setCode] = useState(trackingCode ?? "");
  const [carrierValue, setCarrierValue] = useState(carrier ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <form
      className="flex min-w-44 flex-col gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        setMessage(null);
        startTransition(async () => {
          const result = await updateOrderTrackingAction({
            orderId,
            trackingCode: code,
            carrier: carrierValue,
          });
          setMessage(result.success ? "Rastreio salvo." : result.error);
          if (result.success) router.refresh();
        });
      }}
    >
      <input
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="Código de rastreio"
        aria-label="Código de rastreio"
        className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-ink outline-none focus:border-navy"
      />
      <input
        value={carrierValue}
        onChange={(e) => setCarrierValue(e.target.value)}
        placeholder="Transportadora"
        aria-label="Transportadora"
        className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-ink outline-none focus:border-navy"
      />
      <button
        type="submit"
        disabled={isPending}
        className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-ink hover:bg-paper disabled:opacity-60"
      >
        {isPending ? "Salvando..." : "Salvar rastreio"}
      </button>
      {message && <span className="text-xs text-ink-soft">{message}</span>}
    </form>
  );
}
