"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createChargeAction } from "@/actions/plataforma/cobranca";

const field = "mt-1 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm outline-none focus:border-navy";

export default function SendChargeForm({ stores }: { stores: { id: string; name: string }[] }) {
  const router = useRouter();
  const [storeId, setStoreId] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("Uso da plataforma Vecorion");
  const [days, setDays] = useState("5");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  function send() {
    setMessage(null);
    startTransition(async () => {
      const r = await createChargeAction({ storeId, amount, description, days });
      if (r.success) {
        setMessage({ ok: true, text: "Cobrança enviada. O lojista já a vê em Pagamentos e gera o Pix na hora." });
        setAmount("");
        router.refresh();
      } else {
        setMessage({ ok: false, text: r.error });
      }
    });
  }

  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <h2 className="text-base font-semibold text-ink">Enviar cobrança</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Você define o valor agora. O lojista paga por Pix, com QR code gerado na hora, e a confirmação é automática. Se passar 3 dias do vencimento sem pagar, o painel da loja fica bloqueado até o pagamento.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium text-ink sm:col-span-2">Loja
          <select value={storeId} onChange={(e) => setStoreId(e.target.value)} className={field}>
            <option value="">Escolha a loja</option>
            {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-ink">Valor (R$)
          <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="Ex.: 90,00" className={field} />
        </label>
        <label className="text-sm font-medium text-ink">Prazo para pagar (dias)
          <input value={days} onChange={(e) => setDays(e.target.value)} inputMode="numeric" className={field} />
        </label>
        <label className="text-sm font-medium text-ink sm:col-span-2">Descrição
          <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={120} className={field} />
        </label>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <button type="button" onClick={send} disabled={isPending || !storeId || !amount} className="rounded-full bg-navy px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-40">
          {isPending ? "Enviando..." : "Enviar cobrança"}
        </button>
        {message && <span role={message.ok ? "status" : "alert"} className={`text-xs ${message.ok ? "text-ink-soft" : "text-status-danger"}`}>{message.text}</span>}
      </div>
    </section>
  );
}
