"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { checkServicePaymentAction, startServicePaymentAction, type PixContratacao } from "@/actions/conta/servico-pagamento";
import { formatarReais } from "@/data/servicos";

interface Props {
  projectId: string;
  kind: string;
  /** Valor a pagar agora (1º mês 90% OFF ou pacote); null = orçamento ainda não fechado. */
  amountCents: number | null;
  mensalCents: number | null;
  jaPago: boolean;
  voltaHref: string;
}

export default function PagamentoServico({ projectId, kind, amountCents, mensalCents, jaPago, voltaHref }: Props) {
  const router = useRouter();
  const [consent, setConsent] = useState(false);
  const [pix, setPix] = useState<PixContratacao | null>(null);
  const [pago, setPago] = useState(jaPago);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isPending, startTransition] = useTransition();
  const assinatura = mensalCents !== null;

  useEffect(() => {
    if (!pix || pago || pix.jaPago) return;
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
      const r = await startServicePaymentAction(projectId, consent);
      if (!r.success) return setError(r.error);
      setPix(r.data);
      if (r.data.jaPago) setPago(true);
    });
  }

  async function copiar() {
    if (!pix?.qrCode) return;
    await navigator.clipboard.writeText(pix.qrCode).catch(() => undefined);
    setCopied(true);
  }

  if (pago) {
    return (
      <div className="rounded-2xl border border-status-success/40 bg-status-success-bg p-6">
        <h2 className="text-lg font-semibold text-ink">Pagamento confirmado</h2>
        <p className="mt-2 text-sm text-ink">
          {assinatura
            ? "Seu primeiro mês com 90% OFF está ativo. A Vecorion já recebeu seu briefing e você acompanha análise, produção e entrega no card do pedido."
            : "Pacote pago. A Vecorion já recebeu seu briefing e você acompanha a produção e a entrega no card do pedido."}
        </p>
        <Link href={voltaHref} className="mt-4 inline-block rounded-full bg-navy px-6 py-3 text-sm font-semibold text-white hover:opacity-90">
          Ver o card do meu pedido
        </Link>
      </div>
    );
  }

  if (amountCents === null) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-6">
        <h2 className="text-lg font-semibold text-ink">
          {kind === "robo" || kind === "curso"
            ? "Briefing recebido — valor a definir"
            : "Briefing recebido — fechando o valor do pacote"}
        </h2>
        <p className="mt-2 text-sm text-ink-soft">
          {kind === "robo" || kind === "curso" ? (
            <>
              O valor mensal deste serviço ainda está a definir na Vecorion. Seu briefing já está registrado,
              nada é cobrado por enquanto e, quando o valor for definido, ele aparece aqui e no card do pedido
              com 90% OFF no primeiro mês.
            </>
          ) : (
            <>
              {kind === "videos" ? "Vídeos" : "Imagens"} são pacote fechado conforme o briefing, sem mensalidade.
              A Vecorion confere o pedido e o valor aparece aqui e no card do pedido para você aprovar e pagar no
              Pix antes da produção. Nada é cobrado sem você aprovar.
            </>
          )}
        </p>
        <Link href={voltaHref} className="mt-4 inline-block rounded-full bg-navy px-6 py-3 text-sm font-semibold text-white hover:opacity-90">
          Ver o card do meu pedido
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 rounded-2xl border border-line bg-surface p-6 shadow-sm">
      <div>
        <p className="font-mono-label text-xs uppercase text-navy">{assinatura ? "1º mês com 90% OFF" : "Pacote fechado"}</p>
        <p className="mt-2 text-3xl font-semibold text-ink">{formatarReais(amountCents)}</p>
        {assinatura && (
          <p className="mt-1 text-sm text-ink-soft">
            Depois, {formatarReais(mensalCents)}/mês a partir do 2º mês, no Pix Automático.
            {kind === "gestao-anuncios" &&
              " Esse valor é a taxa de gestão (20% do investimento informado); a mídia é separada e paga por você na sua conta de anúncio."}
          </p>
        )}
      </div>

      {assinatura && !pix && (
        <label className="flex items-start gap-3 rounded-xl bg-paper p-4 text-sm text-ink">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0"
          />
          <span>
            Autorizo o <strong>Pix Automático</strong> de {formatarReais(mensalCents)}/mês a partir do 2º mês,
            na mesma data do pagamento de hoje. Posso cancelar a assinatura falando com a Vecorion.
          </span>
        </label>
      )}

      {!pix ? (
        <button
          type="button"
          onClick={gerar}
          disabled={isPending || (assinatura && !consent)}
          className="self-start rounded-full bg-navy px-8 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-40"
        >
          {isPending ? "Gerando Pix..." : `Pagar ${formatarReais(amountCents)} no Pix`}
        </button>
      ) : (
        <div className="flex flex-col items-start gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`data:image/png;base64,${pix.qrCodeBase64}`} alt="QR Code Pix para pagar a contratação" className="h-56 w-56 rounded-2xl border border-line bg-white p-2" />
          <p className="text-sm text-ink-soft">
            Aponte a câmera do app do seu banco para o QR Code ou copie o código Pix. Assim que o pagamento cair,
            esta tela confirma sozinha.
          </p>
          <button type="button" onClick={copiar} className="rounded-full border border-line px-6 py-2.5 text-sm font-semibold text-ink hover:bg-paper">
            {copied ? "Código copiado" : "Copiar código Pix"}
          </button>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-status-danger">{error}</p>}
    </div>
  );
}
