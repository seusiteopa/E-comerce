"use client";
import { useState, useTransition } from "react";
import { lancarPedidoExistenteAction } from "@/actions/plataforma/briefings";

export default function LancarPedidoExistente() {
  const [f, setF] = useState({ name: "", whatsapp: "", email: "", business: "", siteUrl: "" });
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const campo = "min-h-12 w-full rounded-xl border border-border bg-surface px-3 text-base text-ink";
  return (
    <section className="rounded-2xl border border-border bg-surface p-4">
      <h2 className="text-base font-semibold text-ink">Cadastrar site já feito</h2>
      <p className="mt-1 text-sm text-ink-soft">Para site que você já entregou fora do sistema. Entra como pedido de site concluído, sem criar conta do cliente e sem marcar pagamento.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <input className={campo} placeholder="Nome do cliente" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <input className={campo} placeholder="Nome do negócio" value={f.business} onChange={(e) => setF({ ...f, business: e.target.value })} />
        <input className={campo} placeholder="WhatsApp com DDD" inputMode="tel" value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} />
        <input className={campo} placeholder="E-mail (opcional)" inputMode="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <input className={`${campo} sm:col-span-2`} placeholder="Link do site (https://...)" inputMode="url" value={f.siteUrl} onChange={(e) => setF({ ...f, siteUrl: e.target.value })} />
      </div>
      <button type="button" disabled={pending} className="mt-4 min-h-12 w-full rounded-xl bg-navy px-4 font-semibold text-white disabled:opacity-60 sm:w-auto"
        onClick={() => start(async () => { const r = await lancarPedidoExistenteAction(f); setMsg(r.success ? "Site cadastrado. Atualize a página para ver na lista." : r.error); if (r.success) setF({ name: "", whatsapp: "", email: "", business: "", siteUrl: "" }); })}>
        {pending ? "Cadastrando..." : "Cadastrar site entregue"}
      </button>
      {msg ? <p className="mt-3 text-sm text-ink">{msg}</p> : null}
    </section>
  );
}
