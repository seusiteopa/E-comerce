"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setProjectStageAction } from "@/actions/plataforma/projeto-etapa";

const STAGES: [string, string][] = [
  ["briefing", "Briefing recebido"],
  ["producao", "Em produção"],
  ["aprovacao", "Aguardando aprovação do cliente"],
  ["publicado", "Publicado / entregue"],
  ["encerrado", "Encerrado"],
];

/** Etapa do projeto. Ao entrar em produção, a versão do briefing daquele momento fica registrada. */
export default function ProjectStageControl({ projectId, stage, currentVersion, productionVersion }: { projectId: string; stage: string; currentVersion: number; productionVersion: number | null }) {
  const router = useRouter();
  const [value, setValue] = useState(stage);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function save() {
    setMessage(null);
    startTransition(async () => {
      const r = await setProjectStageAction(projectId, value);
      if (r.success) {
        setMessage("Etapa atualizada.");
        router.refresh();
      } else {
        setMessage(r.error);
      }
    });
  }

  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <h2 className="text-base font-semibold text-ink">Etapa do projeto</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Briefing na versão {currentVersion}.{productionVersion ? ` Produção iniciada com a versão ${productionVersion}.` : " A versão fica registrada quando a produção começar."}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <select value={value} onChange={(e) => setValue(e.target.value)} className="rounded-xl border border-line bg-surface px-3 py-2 text-sm">
          {STAGES.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
        <button type="button" onClick={save} disabled={isPending || value === stage} className="rounded-full bg-navy px-5 py-2 text-sm font-semibold text-white disabled:opacity-40">{isPending ? "Salvando..." : "Salvar etapa"}</button>
        {message && <span role="status" className="text-xs text-ink-soft">{message}</span>}
      </div>
    </section>
  );
}
