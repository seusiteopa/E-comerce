"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setServicePriceAction } from "@/actions/plataforma/servico-registros";
import { setAppPricesAction } from "@/actions/plataforma/aplicativos";
import { formatarReais, primeiroMesCents } from "@/data/servicos";

const input = "w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-navy";

function LinhaPreco({ kind, nome, atualCents }: { kind: "robo" | "curso" | "restaurante"; nome: string; atualCents: number | null }) {
  const router = useRouter();
  const [valor, setValor] = useState(atualCents ? (atualCents / 100).toFixed(2).replace(".", ",") : "");
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function salvar() {
    const cents = valor.trim()
      ? Math.round(Number(valor.replace(/\./g, "").replace(",", ".")) * 100)
      : null;
    setMessage(null);
    startTransition(async () => {
      const r = await setServicePriceAction(kind, cents);
      if (r.success) {
        setMessage(
          cents
            ? `Preço salvo: ${formatarReais(cents)}/mês (1º mês ${formatarReais(primeiroMesCents(cents))} com 90% OFF).`
            : "Preço limpo: volta a “valor a definir” e nada é cobrado."
        );
        router.refresh();
      } else {
        setMessage(r.error ?? "Não foi possível salvar.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-line bg-paper p-4">
      <p className="text-sm font-semibold text-ink">
        {nome}{" "}
        <span className="font-normal text-ink-soft">
          — atual: {atualCents ? `${formatarReais(atualCents)}/mês` : "valor a definir (não cobra)"}
        </span>
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm text-ink">
          Valor mensal (R$)
          <input
            className={`${input} mt-1 w-40`}
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            placeholder="Vazio = a definir"
            inputMode="decimal"
          />
        </label>
        <button
          type="button"
          disabled={isPending}
          onClick={salvar}
          className="rounded-full bg-navy px-5 py-2 text-sm font-semibold text-white disabled:opacity-40"
        >
          Salvar preço
        </button>
      </div>
      {message && <p role="status" className="text-xs text-ink-soft">{message}</p>}
    </div>
  );
}

function parseReais(valor: string): number | null {
  return valor.trim() ? Math.round(Number(valor.replace(/\./g, "").replace(",", ".")) * 100) : null;
}

/** Preços do aplicativo (Etapa 5): mensal por loja/site + taxa única da Play Store. */
function LinhaPrecoApp({ mensalCents, playStoreTaxaCents }: { mensalCents: number | null; playStoreTaxaCents: number | null }) {
  const router = useRouter();
  const [mensal, setMensal] = useState(mensalCents ? (mensalCents / 100).toFixed(2).replace(".", ",") : "");
  const [taxa, setTaxa] = useState(playStoreTaxaCents ? (playStoreTaxaCents / 100).toFixed(2).replace(".", ",") : "");
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function salvar() {
    const mensalValor = parseReais(mensal);
    const taxaValor = parseReais(taxa);
    setMessage(null);
    startTransition(async () => {
      const r = await setAppPricesAction(mensalValor, taxaValor);
      if (r.success) {
        setMessage(
          `Salvo: aplicativo ${mensalValor ? `${formatarReais(mensalValor)}/mês por loja/site (1º mês ${formatarReais(primeiroMesCents(mensalValor))})` : "valor a definir"}; Play Store ${taxaValor ? `taxa única de ${formatarReais(taxaValor)}` : "valor a definir"}.`
        );
        router.refresh();
      } else {
        setMessage(r.error ?? "Não foi possível salvar.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-line bg-paper p-4 sm:col-span-2">
      <p className="text-sm font-semibold text-ink">
        Aplicativo (transformar loja/site em app){" "}
        <span className="font-normal text-ink-soft">
          — atual: {mensalCents ? `${formatarReais(mensalCents)}/mês por loja/site` : "valor a definir (não cobra)"}
          {" · "}Play Store: {playStoreTaxaCents ? `taxa única de ${formatarReais(playStoreTaxaCents)}` : "valor a definir"}
        </span>
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm text-ink">
          Mensalidade do app (R$/mês)
          <input className={`${input} mt-1 w-40`} value={mensal} onChange={(e) => setMensal(e.target.value)} placeholder="Vazio = a definir" inputMode="decimal" />
        </label>
        <label className="text-sm text-ink">
          Taxa única Play Store (R$)
          <input className={`${input} mt-1 w-44`} value={taxa} onChange={(e) => setTaxa(e.target.value)} placeholder="Vazio = a definir" inputMode="decimal" />
        </label>
        <button type="button" disabled={isPending} onClick={salvar} className="rounded-full bg-navy px-5 py-2 text-sm font-semibold text-white disabled:opacity-40">
          Salvar preços do app
        </button>
      </div>
      {message && <p role="status" className="text-xs text-ink-soft">{message}</p>}
    </div>
  );
}

/** Preços configuráveis (robô/curso/app) no painel: vazio = "valor a definir". */
export default function PrecosConfiguraveis({
  precos,
  precosApp,
}: {
  precos: Record<"robo" | "curso" | "app" | "restaurante", number | null>;
  precosApp: { mensalCents: number | null; playStoreTaxaCents: number | null };
}) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <h2 className="text-base font-semibold text-ink">Preços a definir (robô, curso, aplicativo e restaurante)</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Enquanto o valor estiver vazio, as páginas mostram “valor a definir / falar com a Vecorion”, o cliente pode
        enviar o briefing e nada é cobrado. Ao definir, vale o 90% OFF no primeiro mês da assinatura.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <LinhaPreco kind="robo" nome="Robô Instagram + WhatsApp" atualCents={precos.robo} />
        <LinhaPreco kind="curso" nome="Curso online" atualCents={precos.curso} />
        <LinhaPreco kind="restaurante" nome="Sistema para restaurante e lanchonete" atualCents={precos.restaurante} />
        <LinhaPrecoApp mensalCents={precosApp.mensalCents} playStoreTaxaCents={precosApp.playStoreTaxaCents} />
      </div>
    </section>
  );
}
