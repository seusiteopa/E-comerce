"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatCurrency, formatDate } from "@/lib/format";
import {
  COMISSAO_SOURCE_LABEL,
  COMISSAO_STATUS_LABEL,
  periodoLabel,
  resumirExtrato,
  type ComissaoSourceKind,
  type ComissaoStatus,
} from "@/lib/partners/comissao";
import { setCommissionEntryStatusAction } from "@/actions/plataforma/parceiros";

export interface ExtratoLancamento {
  id: string;
  clientName: string;
  partnerName?: string;
  source_kind: string;
  description: string;
  base_amount_cents: number;
  commission_percent: number;
  commission_cents: number;
  reference_at: string;
  status: string;
}

/**
 * Extrato da comissão recorrente (Etapa 6): o que gerou, quanto, período e
 * status, por agência e por cliente. Percentual vazio = "a definir", sem
 * cálculo. Pagamento é por fora; aqui só o registro (admin marca pago).
 */
export default function ExtratoComissao({
  lancamentos,
  percentual,
  admin = false,
  mostrarAgencia = false,
}: {
  lancamentos: ExtratoLancamento[];
  /** Percentual vigente; null = a definir. */
  percentual: number | null;
  admin?: boolean;
  mostrarAgencia?: boolean;
}) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const resumo = resumirExtrato(lancamentos);

  function mudarStatus(id: string, status: ComissaoStatus) {
    setMessage(null);
    startTransition(async () => {
      const r = await setCommissionEntryStatusAction({ entryId: id, status });
      if (r.success) router.refresh();
      else setMessage(r.error);
    });
  }

  if (percentual === null && lancamentos.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-surface p-5">
        <p className="text-sm font-semibold text-ink">Comissão a definir</p>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">
          O percentual da comissão ainda não foi definido no painel, então nada é calculado por
          enquanto. Quando o percentual for definido, os lançamentos das assinaturas e vendas dos
          clientes da carteira aparecem aqui.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card-tech rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">A pagar</p>
          <p className="mt-1 text-xl font-semibold text-ink">{formatCurrency(resumo.pendenteCents / 100)}</p>
        </div>
        <div className="card-tech rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Já pago</p>
          <p className="mt-1 text-xl font-semibold text-ink">{formatCurrency(resumo.pagoCents / 100)}</p>
        </div>
        <div className="card-tech rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
            Percentual vigente
          </p>
          <p className="mt-1 text-xl font-semibold text-ink">
            {percentual === null ? "A definir" : `${String(percentual).replace(".", ",")}%`}
          </p>
        </div>
      </div>

      {lancamentos.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line bg-surface p-5 text-sm text-ink-soft">
          Nenhum lançamento ainda. A comissão aparece aqui quando um cliente da carteira paga uma
          assinatura ou vende na loja dele.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs uppercase tracking-wide text-ink-soft">
                <th scope="col" className="px-4 py-3 font-semibold">O que gerou</th>
                <th scope="col" className="px-4 py-3 font-semibold">Cliente</th>
                {mostrarAgencia && <th scope="col" className="px-4 py-3 font-semibold">Agência</th>}
                <th scope="col" className="px-4 py-3 font-semibold">Período</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Base</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Comissão</th>
                <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                {admin && <th scope="col" className="px-4 py-3 font-semibold">Ação</th>}
              </tr>
            </thead>
            <tbody>
              {lancamentos.map((l) => (
                <tr key={l.id} className="border-b border-line/60 last:border-0">
                  <td className="px-4 py-3">
                    <span className="font-medium text-ink">{l.description}</span>
                    <span className="block text-xs text-ink-soft">
                      {COMISSAO_SOURCE_LABEL[l.source_kind as ComissaoSourceKind] ?? l.source_kind} ·{" "}
                      {formatDate(l.reference_at)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-ink-soft">{l.clientName}</td>
                  {mostrarAgencia && <td className="px-4 py-3 text-ink-soft">{l.partnerName ?? "—"}</td>}
                  <td className="px-4 py-3 text-ink-soft">{periodoLabel(l.reference_at)}</td>
                  <td className="px-4 py-3 text-right text-ink-soft">
                    {formatCurrency(l.base_amount_cents / 100)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-ink">
                    {formatCurrency(l.commission_cents / 100)}
                    <span className="block text-xs font-normal text-ink-soft">
                      {String(l.commission_percent).replace(".", ",")}%
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        l.status === "pago"
                          ? "bg-emerald-100 text-emerald-800"
                          : l.status === "cancelado"
                            ? "bg-red-100 text-red-800"
                            : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {COMISSAO_STATUS_LABEL[l.status as ComissaoStatus] ?? l.status}
                    </span>
                  </td>
                  {admin && (
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        {l.status !== "pago" && (
                          <button
                            type="button"
                            disabled={pending}
                            onClick={() => mudarStatus(l.id, "pago")}
                            className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-ink transition hover:border-navy disabled:opacity-50"
                          >
                            Marcar pago
                          </button>
                        )}
                        {l.status === "pendente" && (
                          <button
                            type="button"
                            disabled={pending}
                            onClick={() => mudarStatus(l.id, "cancelado")}
                            className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-ink-soft transition hover:border-red-300 disabled:opacity-50"
                          >
                            Cancelar
                          </button>
                        )}
                        {l.status !== "pendente" && (
                          <button
                            type="button"
                            disabled={pending}
                            onClick={() => mudarStatus(l.id, "pendente")}
                            className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-ink-soft transition hover:border-navy disabled:opacity-50"
                          >
                            Voltar p/ pendente
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {message && (
        <p role="status" className="text-sm text-red-700">
          {message}
        </p>
      )}
    </div>
  );
}
