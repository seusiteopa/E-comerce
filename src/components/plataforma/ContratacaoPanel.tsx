"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  setDeliveryInfoAction,
  setPackageQuoteAction,
  setPixAutomaticoStatusAction,
} from "@/actions/plataforma/servico-contratacao";
import { formatarReais } from "@/data/servicos";
import { ASSINATURA_STATUS_LABEL, PAGAMENTO_STATUS_LABEL, PIX_AUTOMATICO_LABEL, pixAutomaticoPendente } from "@/lib/billing/contratacao";

export interface ContratacaoInfo {
  projectId: string;
  kind: string;
  packageAmountCents: number | null;
  quoteNote: string | null;
  deliveryUrl: string | null;
  deliveryOgImageUrl: string | null;
  deliveryNote: string | null;
  clientDecision: string | null;
  clientDecisionNote: string | null;
  subscription: {
    id: string;
    status: string;
    monthlyAmountCents: number;
    firstMonthAmountCents: number;
    firstMonthPaidAt: string | null;
    nextChargeAt: string | null;
    pixAutomaticoStatus: string;
    consentAt: string | null;
  } | null;
  payments: { id: string; kind: string; amountCents: number; status: string; paidAt: string | null }[];
}

const input = "w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-navy";
const PIX_OPCOES: [string, string][] = [
  ["pendente_configuracao", "Pendente de configuração"],
  ["aguardando_autorizacao", "Aguardando autorização no banco"],
  ["autorizado", "Autorizado (confirmado pelo provedor)"],
  ["recusado", "Recusado"],
  ["cancelado", "Cancelado"],
];

/** Contratação no painel de briefings: pagamento, assinatura, orçamento e entrega no card. */
export default function ContratacaoPanel({ info }: { info: ContratacaoInfo }) {
  const router = useRouter();
  const [quote, setQuote] = useState(info.packageAmountCents ? (info.packageAmountCents / 100).toFixed(2).replace(".", ",") : "");
  const [quoteNote, setQuoteNote] = useState(info.quoteNote ?? "");
  const [deliveryUrl, setDeliveryUrl] = useState(info.deliveryUrl ?? "");
  const [ogUrl, setOgUrl] = useState(info.deliveryOgImageUrl ?? "");
  const [deliveryNote, setDeliveryNote] = useState(info.deliveryNote ?? "");
  const [pixStatus, setPixStatus] = useState(info.subscription?.pixAutomaticoStatus ?? "pendente_configuracao");
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const pacote = info.kind === "imagens" || info.kind === "videos";

  function run(task: () => Promise<{ success: boolean; error?: string }>, ok: string) {
    setMessage(null);
    startTransition(async () => {
      const r = await task();
      if (r.success) {
        setMessage(ok);
        router.refresh();
      } else {
        setMessage(r.error ?? "Não foi possível concluir.");
      }
    });
  }

  function salvarOrcamento() {
    const cents = Math.round(Number(quote.replace(/\./g, "").replace(",", ".")) * 100);
    run(() => setPackageQuoteAction(info.projectId, cents, quoteNote), "Orçamento salvo: o cliente já pode aprovar e pagar no card.");
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-base font-semibold text-ink">Contratação e pagamento</h2>
        {info.subscription ? (
          <div className="mt-3 flex flex-col gap-2 text-sm text-ink">
            <p>
              Assinatura: <strong>{ASSINATURA_STATUS_LABEL[info.subscription.status] ?? info.subscription.status}</strong>
              {" "}· 1º mês {formatarReais(info.subscription.firstMonthAmountCents)} (90% OFF)
              {" "}· depois {formatarReais(info.subscription.monthlyAmountCents)}/mês
              {info.subscription.nextChargeAt
                ? ` · próxima cobrança em ${new Date(`${info.subscription.nextChargeAt}T12:00:00Z`).toLocaleDateString("pt-BR")}`
                : ""}
            </p>
            <p>
              Pix Automático: <strong>{PIX_AUTOMATICO_LABEL[info.subscription.pixAutomaticoStatus] ?? info.subscription.pixAutomaticoStatus}</strong>
              {info.subscription.consentAt ? " · consentimento do cliente registrado" : " · cliente ainda não autorizou"}
            </p>
            {pixAutomaticoPendente(info.subscription.pixAutomaticoStatus) && (
              <p role="status" className="rounded-xl bg-status-warning-bg p-3 text-xs text-ink">
                Pendência: o Mercado Pago não expõe hoje API documentada de Pix Automático para a conta da
                plataforma. A autorização fica registrada e a cobrança mensal segue pelo fluxo de cobranças
                (Pix enviado ao cliente) até a ativação no provedor. Só marque “autorizado” com confirmação real.
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <select
                aria-label="Estado do Pix Automático"
                value={pixStatus}
                onChange={(e) => setPixStatus(e.target.value)}
                className="rounded-xl border border-line bg-surface px-3 py-2 text-sm"
              >
                {PIX_OPCOES.map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
              <button
                type="button"
                disabled={isPending || pixStatus === info.subscription.pixAutomaticoStatus}
                onClick={() => run(() => setPixAutomaticoStatusAction(info.subscription!.id, pixStatus), "Estado do Pix Automático atualizado.")}
                className="rounded-full bg-navy px-5 py-2 text-sm font-semibold text-white disabled:opacity-40"
              >
                Salvar estado
              </button>
            </div>
          </div>
        ) : pacote ? (
          <p className="mt-3 text-sm text-ink-soft">Pacote fechado, sem mensalidade nem Pix Automático.</p>
        ) : (
          <p className="mt-3 text-sm text-ink-soft">
            Assinatura ainda não registrada (briefing antigo ou migration 038 pendente). Ela é criada quando o
            cliente abrir o pagamento.
          </p>
        )}

        {info.payments.length > 0 ? (
          <ul className="mt-4 flex flex-col gap-1 text-sm text-ink">
            {info.payments.map((p) => (
              <li key={p.id}>
                {p.kind === "primeiro_mes" ? "1º mês (90% OFF)" : p.kind === "pacote" ? "Pacote" : "Mensalidade"}:{" "}
                <strong>{formatarReais(p.amountCents)}</strong> · {PAGAMENTO_STATUS_LABEL[p.status] ?? p.status}
                {p.paidAt ? ` · pago em ${new Date(p.paidAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : ""}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-ink-soft">Nenhum pagamento gerado ainda.</p>
        )}

        {info.clientDecision && (
          <p className="mt-4 rounded-xl bg-paper p-3 text-sm text-ink">
            Cliente: <strong>{info.clientDecision === "confirmado" ? "confirmou a entrega" : "pediu ajuste"}</strong>
            {info.clientDecisionNote ? ` — “${info.clientDecisionNote}”` : ""}
          </p>
        )}
      </section>

      {pacote && (
        <section className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="text-base font-semibold text-ink">Valor do pacote</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Feche o valor conforme o briefing. Ele aparece no card do cliente para aprovar e pagar no Pix antes da produção.
          </p>
          <div className="mt-3 flex flex-col gap-3">
            <label className="text-sm text-ink">
              Valor (R$)
              <input className={`${input} mt-1`} value={quote} onChange={(e) => setQuote(e.target.value)} placeholder="Ex.: 150,00" inputMode="decimal" />
            </label>
            <label className="text-sm text-ink">
              Observação do orçamento (opcional)
              <input className={`${input} mt-1`} value={quoteNote} onChange={(e) => setQuoteNote(e.target.value)} placeholder="Ex.: 10 posts + 5 stories" maxLength={300} />
            </label>
            <button type="button" disabled={isPending || !quote} onClick={salvarOrcamento} className="self-start rounded-full bg-navy px-5 py-2 text-sm font-semibold text-white disabled:opacity-40">
              Salvar orçamento
            </button>
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-base font-semibold text-ink">Entrega no card do cliente</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Link da entrega (site/loja/material), ícone/OG e observação. Aparece no card quando o status estiver
          “pronto para conferir” ou “pronto / publicado”.
        </p>
        <div className="mt-3 flex flex-col gap-3">
          <label className="text-sm text-ink">
            Link da entrega
            <input className={`${input} mt-1`} value={deliveryUrl} onChange={(e) => setDeliveryUrl(e.target.value)} placeholder="https://... ou /lojas/minha-loja" />
          </label>
          <label className="text-sm text-ink">
            Ícone / imagem OG (endereço)
            <input className={`${input} mt-1`} value={ogUrl} onChange={(e) => setOgUrl(e.target.value)} placeholder="https://..." />
          </label>
          <label className="text-sm text-ink">
            Observação da entrega
            <textarea className={`${input} mt-1`} rows={2} value={deliveryNote} onChange={(e) => setDeliveryNote(e.target.value)} maxLength={1000} />
          </label>
          <button
            type="button"
            disabled={isPending}
            onClick={() => run(() => setDeliveryInfoAction(info.projectId, { deliveryUrl, ogImageUrl: ogUrl, note: deliveryNote }), "Entrega registrada no card.")}
            className="self-start rounded-full bg-navy px-5 py-2 text-sm font-semibold text-white disabled:opacity-40"
          >
            Salvar entrega
          </button>
        </div>
      </section>
      {message && <p role="status" className="text-sm text-ink-soft">{message}</p>}
    </div>
  );
}
