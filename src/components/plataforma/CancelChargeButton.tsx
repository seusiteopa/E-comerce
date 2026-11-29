"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { cancelChargeAction } from "@/actions/plataforma/cobranca";

export default function CancelChargeButton({ invoiceId }: { invoiceId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function cancel() {
    if (!window.confirm("Cancelar esta cobrança? O lojista deixa de vê-la e a loja é liberada se estava bloqueada por ela.")) return;
    startTransition(async () => {
      const r = await cancelChargeAction(invoiceId);
      if (r.success) router.refresh();
      else alert(r.error);
    });
  }

  return <button type="button" onClick={cancel} disabled={isPending} className="text-xs font-semibold text-status-danger hover:underline disabled:opacity-50">{isPending ? "..." : "Cancelar"}</button>;
}
