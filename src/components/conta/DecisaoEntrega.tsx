"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { clientDecisionAction } from "@/actions/conta/servico-pagamento";

/** Confirmar a entrega de imagens/vídeos ou pedir ajuste, pelo card. */
export default function DecisaoEntrega({ projectId, decision }: { projectId: string; decision: string | null }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [showNote, setShowNote] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function decide(kind: "confirmado" | "ajuste_solicitado") {
    setError(null);
    startTransition(async () => {
      const r = await clientDecisionAction(projectId, kind, note);
      if (!r.success) return setError(r.error);
      router.refresh();
    });
  }

  if (decision === "confirmado") {
    return <p className="text-sm font-semibold text-status-success">Entrega confirmada por você. Obrigado!</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {decision === "ajuste_solicitado" && (
        <p className="text-sm text-ink-soft">Ajuste solicitado — a Vecorion está trabalhando nele.</p>
      )}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={isPending}
          onClick={() => decide("confirmado")}
          className="rounded-full bg-status-success px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-40"
        >
          Confirmar entrega
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => setShowNote((v) => !v)}
          className="rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-paper disabled:opacity-40"
        >
          Pedir ajuste
        </button>
      </div>
      {showNote && (
        <div className="flex flex-col gap-2">
          <label className="text-sm text-ink">
            O que precisa de ajuste?
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              maxLength={1000}
              className="mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-navy"
              placeholder="Ex.: trocar a cor do fundo e deixar o texto maior"
            />
          </label>
          <button
            type="button"
            disabled={isPending || note.trim().length < 3}
            onClick={() => decide("ajuste_solicitado")}
            className="self-start rounded-full bg-navy px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-40"
          >
            {isPending ? "Enviando..." : "Enviar pedido de ajuste"}
          </button>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-status-danger">{error}</p>}
    </div>
  );
}
