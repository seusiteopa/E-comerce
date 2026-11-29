"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { checkInvoicePaidAction, generateInvoicePixAction, type InvoicePix } from "@/actions/admin/cobranca-pix";

/** Cobrança em aberto: gera o Pix na hora (QR code e código copia e cola) e confirma o pagamento sozinha. */
export default function FaturaPix({ invoiceId, title, amountLabel, dueLabel, late }: { invoiceId: string; title: string; amountLabel: string; dueLabel: string; late: boolean }) {
  const router = useRouter();
  const [pix, setPix] = useState<InvoicePix | null>(null);
  const [paid, setPaid] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  function stop() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  }

  useEffect(() => stop, []);

  function generate() {
    setError(null);
    startTransition(async () => {
      const result = await generateInvoicePixAction(invoiceId);
      if (!result.success) return setError(result.error);
      setPix(result.data);
      stop();
      timer.current = setInterval(async () => {
        const check = await checkInvoicePaidAction(invoiceId);
        if (check.success && check.data.paid) {
          stop();
          setPaid(true);
          router.refresh();
        }
      }, 5000);
    });
  }

  async function copy() {
    if (!pix) return;
    try {
      await navigator.clipboard.writeText(pix.qrCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copie o código Pix:", pix.qrCode);
    }
  }

  if (paid) {
    return (
      <div role="status" className="rounded-2xl border border-status-success/40 bg-status-success-bg p-5">
        <p className="text-base font-semibold text-status-success">Pagamento confirmado!</p>
        <p className="mt-1 text-sm text-ink-soft">{title} · {amountLabel}. Obrigado!</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-ink">{title}</h2>
          <p className="mt-1 text-sm text-ink-soft">Valor: <strong className="text-ink">{amountLabel}</strong> · vence em {dueLabel}</p>
        </div>
        {late && <span className="rounded-full bg-status-danger-bg px-3 py-1 text-xs font-semibold text-status-danger">Vencida</span>}
      </div>

      {!pix ? (
        <div className="mt-4">
          <button type="button" onClick={generate} disabled={isPending} className="rounded-full bg-navy px-6 py-3 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">
            {isPending ? "Gerando Pix..." : "Pagar com Pix"}
          </button>
        </div>
      ) : (
        <div className="mt-4 flex flex-col items-center gap-3 sm:items-start">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`data:image/png;base64,${pix.qrCodeBase64}`} alt="QR code do Pix" className="h-52 w-52 rounded-xl border border-line bg-white p-2" />
          <p className="text-sm text-ink">Aponte a câmera do app do seu banco para o QR code, ou copie o código abaixo.</p>
          <code className="w-full break-all rounded-lg bg-paper p-3 text-xs text-ink">{pix.qrCode}</code>
          <button type="button" onClick={copy} className="rounded-full border border-line px-5 py-2 text-sm font-semibold text-ink hover:bg-paper">{copied ? "Código copiado!" : "Copiar código Pix"}</button>
          <p className="text-xs text-ink-soft">Estamos aguardando o pagamento. Esta tela confirma sozinha assim que o Pix cair.</p>
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-status-danger">{error}</p>}
    </div>
  );
}
