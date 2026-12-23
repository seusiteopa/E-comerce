"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { startSubscriptionPaymentAction } from "@/actions/conta/assinatura-pagamento";
import { checkServicePaymentAction, type PixContratacao } from "@/actions/conta/servico-pagamento";
import { formatarReais } from "@/data/servicos";

interface Props {
  subscriptionId: string;
  /** Valor a pagar agora (1º mês 90% OFF ou mensalidade). */
  amountCents: number;
  mensalCents: number;
  primeiroMes: boolean;
  /** Já autorizou o Pix Automático antes (não pede de novo). */
  jaAutorizou: boolean;
  rotulo: string;
}

/** Botão pagar/reativar da aba de assinaturas, com Pix e conferência automática. */
export default function PagarAssinatura({ subscriptionId, amountCents, mensalCents, primeiroMes, jaAutorizou, rotulo }: Props) {
  const router = useRouter();
  const [consent, setConsent] = useState(jaAutorizou);
  const [pix, setPix] = useState<PixContratacao | null>(null);
  const [pago, setPago] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!pix || pago) return;
    const timer = setInterval(async () => {
      const r = await checkServicePaymentAction(pix.paymentId);
      if (r.success && r.data.pago) {
        setPago(true);
        router.refresh();
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [pix, pago, router]);

  function gerar() {
    setError(null);
    startTransition(async () => {
      const r = await startSubscriptionPaymentAction(subscriptionId, consent);
      if (!r.success) return setError(r.error);
      setPix(r.data);
      if (r.data.jaPago) setPago(true);
    });
  }

  if (pago) {
    return <p role="status" className="rounded-xl bg-status-success-bg px-4 py-3 text-sm font-semibold text-status-success">Pagamento confirmado — assinatura ativa.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {primeiroMes && !jaAutorizou && !pix && (
        <label className="flex items-start gap-3 rounded-xl bg-paper p-3 text-sm text-ink">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-navy"
          />
          <span>
            Autorizo o <strong>Pix Automático</strong> de {formatarReais(mensalCents)}/mês a partir do 2º mês.
            O 1º mês é {formatarReais(amountCents)} (90% OFF).
          </span>
        </label>
      )}
      {!pix ? (
        <button
          type="button"
          onClick={gerar}
          disabled={isPending || (primeiroMes && !jaAutorizou && !consent)}
          className="self-start rounded-full bg-ciano px-5 py-2.5 text-sm font-bold text-navy-deep transition hover:-translate-y-0.5 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? "Gerando Pix..." : `${rotulo} — ${formatarReais(amountCents)} no Pix`}
        </button>
      ) : (
        <div className="flex flex-col items-start gap-3 rounded-2xl bg-paper p-4">
          <p className="text-sm text-ink">
            Pague <strong>{formatarReais(pix.amountCents)}</strong> no Pix. A confirmação é automática nesta tela.
          </p>
          {pix.qrCodeBase64 && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`data:image/png;base64,${pix.qrCodeBase64}`} alt="QR Code do Pix" className="h-44 w-44 rounded-xl bg-white p-2" />
          )}
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(pix.qrCode).catch(() => undefined);
              setCopied(true);
            }}
            className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink transition hover:bg-paper"
          >
            {copied ? "Código copiado" : "Copiar código Pix"}
          </button>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-status-danger">{error}</p>}
    </div>
  );
}
