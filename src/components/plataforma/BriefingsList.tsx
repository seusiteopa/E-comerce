"use client";

import { useState, useTransition } from "react";
import { updateBriefStatusAction } from "@/actions/plataforma/briefings";
import { deleteBriefAction } from "@/actions/plataforma/exclusoes";
import { BRIEF_STATUS, BRIEF_STATUS_LABEL, type BriefStatus } from "@/lib/briefing/schema";
import { ASSINATURA_STATUS_LABEL, etapaLabel } from "@/lib/billing/contratacao";

export type BriefRow = {
  id: string;
  kindLabel: string;
  name: string;
  whatsapp: string;
  whatsappUrl: string;
  email: string | null;
  business: string | null;
  description: string;
  references_text: string | null;
  deadline: string | null;
  status: BriefStatus;
  created_at: string;
  etapa: string | null;
  pagamento: string | null;
  assinatura: string | null;
};

const FILTROS: [string, string][] = [
  ["todos", "Todos"],
  ["analise", "Em análise"],
  ["producao", "Em produção"],
  ["pronto", "Pronto / conferir"],
  ["aguardando_pagamento", "Aguardando pagamento"],
  ["pago", "Pagos"],
];

export default function BriefingsList({ briefs }: { briefs: BriefRow[] }) {
  const [rows, setRows] = useState(briefs);
  const [filtro, setFiltro] = useState("todos");
  const visiveis = rows.filter((r) => {
    if (filtro === "todos") return true;
    if (filtro === "analise") return r.etapa === "briefing" || (!r.etapa && r.status === "novo");
    if (filtro === "producao") return r.etapa === "producao";
    if (filtro === "pronto") return r.etapa === "aprovacao" || r.etapa === "publicado";
    if (filtro === "aguardando_pagamento") return r.pagamento === "Aguardando pagamento" || r.assinatura === "aguardando_pagamento";
    if (filtro === "pago") return r.pagamento === "Pago";
    return true;
  });
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function changeStatus(id: string, status: BriefStatus) {
    setMessage(null);
    startTransition(async () => {
      const r = await updateBriefStatusAction(id, status);
      if (r.success) setRows((prev) => prev.map((x) => (x.id === id ? { ...x, status } : x)));
      else setMessage(r.error);
    });
  }

  function remove(id: string) {
    if (!window.confirm("Excluir este pedido de serviço?")) return;
    setMessage(null);
    startTransition(async () => {
      const r = await deleteBriefAction(id);
      if (r.success) setRows((prev) => prev.filter((x) => x.id !== id));
      else setMessage(r.error);
    });
  }

  if (rows.length === 0) return <p className="text-sm text-ink-soft">Nenhum pedido de serviço ainda.</p>;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar briefings">
        {FILTROS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={filtro === value}
            onClick={() => setFiltro(value)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${filtro === value ? "border-navy bg-navy text-white" : "border-line text-ink hover:bg-paper"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {visiveis.length === 0 && <p className="text-sm text-ink-soft">Nenhum briefing neste filtro.</p>}
      {visiveis.map((r) => (
        <div key={r.id} className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-ink">
              {r.kindLabel} <span className="font-normal text-ink-soft">· {r.name}{r.business ? ` (${r.business})` : ""}</span>
            </p>
            <select
              aria-label="Situação do pedido"
              value={r.status}
              disabled={pending}
              onChange={(e) => changeStatus(r.id, e.target.value as BriefStatus)}
              className="rounded-lg border border-line bg-surface px-2 py-1 text-xs"
            >
              {BRIEF_STATUS.map((s) => (
                <option key={s} value={s}>{BRIEF_STATUS_LABEL[s]}</option>
              ))}
            </select>
          </div>
          <p className="text-xs text-ink-soft">
            {new Date(r.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}
            {r.deadline ? ` · prazo: ${r.deadline}` : ""}
          </p>
          {(r.etapa || r.pagamento || r.assinatura) && (
            <p className="flex flex-wrap gap-2 text-xs">
              {r.etapa && <span className="rounded-full bg-navy px-2.5 py-1 font-semibold text-white">{etapaLabel(r.etapa)}</span>}
              {r.pagamento && (
                <span className={`rounded-full px-2.5 py-1 font-semibold ${r.pagamento === "Pago" ? "bg-status-success-bg text-status-success" : "bg-status-warning-bg text-status-warning"}`}>
                  {r.pagamento}
                </span>
              )}
              {r.assinatura && (
                <span className="rounded-full bg-paper px-2.5 py-1 font-semibold text-ink">
                  Assinatura: {ASSINATURA_STATUS_LABEL[r.assinatura] ?? r.assinatura}
                </span>
              )}
            </p>
          )}
          <p className="whitespace-pre-line text-sm text-ink">{r.description}</p>
          {r.references_text && <p className="whitespace-pre-line text-xs text-ink-soft">Referências: {r.references_text}</p>}
          <p className="text-sm">
            <a href={`/plataforma/briefings/${r.id}`} className="mr-3 font-semibold text-navy underline">Abrir briefing e entrega</a>
            <a href={r.whatsappUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-navy underline">Chamar no WhatsApp</a>
            <span className="text-ink-soft"> · {r.whatsapp}{r.email ? ` · ${r.email}` : ""}</span>
            <button type="button" onClick={() => remove(r.id)} disabled={pending} className="ml-3 text-xs font-semibold text-status-danger hover:underline disabled:opacity-50">Excluir</button>
          </p>
        </div>
      ))}
      {message && <p role="status" className="text-xs text-ink-soft">{message}</p>}
    </div>
  );
}
