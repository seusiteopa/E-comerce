"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveGa4ConfigAction } from "@/actions/plataforma/regua-analytics";

interface Props {
  alvo: "loja" | "projeto";
  id: string;
  measurementId: string | null;
  propertyId: string | null;
}

/** IDs do GA4 de uma loja/site (propriedade na conta Vecorion). */
export default function Ga4ConfigForm({ alvo, id, measurementId, propertyId }: Props) {
  const router = useRouter();
  const [measurement, setMeasurement] = useState(measurementId ?? "");
  const [property, setProperty] = useState(propertyId ?? "");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function salvar() {
    setMsg(null);
    setError(null);
    startTransition(async () => {
      const r = await saveGa4ConfigAction({ alvo, id, measurementId: measurement, propertyId: property });
      if (!r.success) return setError(r.error);
      setMsg("Salvo.");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="flex flex-col gap-1 text-xs font-medium text-ink-soft">
        ID de medição (G-...)
        <input value={measurement} onChange={(e) => setMeasurement(e.target.value)} placeholder="G-ABC123XYZ"
          className="w-36 rounded-xl border border-line bg-surface px-2.5 py-1.5 text-sm text-ink outline-none focus:border-navy" />
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-ink-soft">
        ID da propriedade (números)
        <input value={property} onChange={(e) => setProperty(e.target.value)} placeholder="123456789"
          className="w-36 rounded-xl border border-line bg-surface px-2.5 py-1.5 text-sm text-ink outline-none focus:border-navy" />
      </label>
      <button type="button" onClick={salvar} disabled={isPending}
        className="rounded-full bg-navy px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50">
        {isPending ? "Salvando..." : "Salvar GA4"}
      </button>
      {msg && <span role="status" className="text-xs font-semibold text-status-success">{msg}</span>}
      {error && <span role="alert" className="text-xs text-status-danger">{error}</span>}
    </div>
  );
}
