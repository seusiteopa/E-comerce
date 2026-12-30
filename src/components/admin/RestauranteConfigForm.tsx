"use client";

import { useState, useTransition } from "react";
import { updateSiteSettingsAction } from "@/actions/admin/configuracoes";
import { restauranteSettings, type RestauranteConfig } from "@/lib/store/restaurante";

const input = "mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-navy";

function reais(cents: number | null): string {
  return cents === null ? "" : (cents / 100).toFixed(2).replace(".", ",");
}
function cents(valor: string): number | null {
  if (!valor.trim()) return null;
  const n = Math.round(Number(valor.replace(/\./g, "").replace(",", ".")) * 100);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Configurações próprias do restaurante: entrega/retirada, preparo, mínimo, taxa, região e endereço. */
export default function RestauranteConfigForm({ config }: { config: RestauranteConfig }) {
  const [entrega, setEntrega] = useState(config.entrega);
  const [retirada, setRetirada] = useState(config.retirada);
  const [tempo, setTempo] = useState(config.tempoPreparoMin?.toString() ?? "");
  const [minimo, setMinimo] = useState(reais(config.pedidoMinimoCents));
  const [taxa, setTaxa] = useState(reais(config.taxaEntregaCents));
  const [regiao, setRegiao] = useState(config.regiao);
  const [endereco, setEndereco] = useState(config.endereco);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function salvar() {
    setMessage(null);
    const tempoMin = tempo.trim() ? Number.parseInt(tempo, 10) : null;
    startTransition(async () => {
      const r = await updateSiteSettingsAction(
        restauranteSettings({
          entrega,
          retirada,
          tempoPreparoMin: tempoMin !== null && Number.isFinite(tempoMin) && tempoMin >= 0 ? tempoMin : null,
          pedidoMinimoCents: cents(minimo),
          taxaEntregaCents: cents(taxa),
          regiao,
          endereco,
        })
      );
      setMessage(r.success ? "Configurações do restaurante salvas." : (r.error ?? "Não foi possível salvar."));
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-6">
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={entrega} onChange={(e) => setEntrega(e.target.checked)} />
          Faz entrega (delivery)
        </label>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={retirada} onChange={(e) => setRetirada(e.target.checked)} />
          Aceita retirada no local
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="text-sm text-ink">
          Tempo médio de preparo (minutos)
          <input className={input} value={tempo} onChange={(e) => setTempo(e.target.value)} inputMode="numeric" placeholder="Ex.: 35" />
        </label>
        <label className="text-sm text-ink">
          Pedido mínimo (R$, vazio = sem mínimo)
          <input className={input} value={minimo} onChange={(e) => setMinimo(e.target.value)} inputMode="decimal" placeholder="Ex.: 25,00" />
        </label>
        <label className="text-sm text-ink">
          Taxa de entrega (R$, vazio = a combinar)
          <input className={input} value={taxa} onChange={(e) => setTaxa(e.target.value)} inputMode="decimal" placeholder="Ex.: 7,00" />
        </label>
      </div>
      <label className="text-sm text-ink">
        Bairros / região que você atende
        <input className={input} value={regiao} onChange={(e) => setRegiao(e.target.value)} placeholder="Ex.: Centro, Jardim Paulista e região — Indaiatuba" />
      </label>
      <label className="text-sm text-ink">
        Endereço do comércio
        <input className={input} value={endereco} onChange={(e) => setEndereco(e.target.value)} placeholder="Rua, número, bairro, cidade" />
      </label>
      <div>
        <button type="button" disabled={isPending} onClick={salvar} className="rounded-full bg-navy px-5 py-2 text-sm font-semibold text-white disabled:opacity-40">
          {isPending ? "Salvando..." : "Salvar configurações"}
        </button>
      </div>
      {message && <p role="status" className="text-sm text-ink-soft">{message}</p>}
    </div>
  );
}
