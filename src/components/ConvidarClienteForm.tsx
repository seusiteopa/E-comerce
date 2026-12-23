"use client";

import { useState, useTransition } from "react";
import { criarConviteClienteAction } from "@/actions/convite";

/**
 * Convidar cliente cadastrado pela agência/admin: o cliente recebe o link,
 * cria a própria senha e os pedidos/sites lançados com o e-mail dele são
 * vinculados à conta. A agência nunca cria senha pelo cliente.
 */
export default function ConvidarClienteForm() {
  const [f, setF] = useState({ name: "", email: "" });
  const [msg, setMsg] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const campo = "min-h-12 w-full rounded-xl border border-border bg-surface px-3 text-base text-ink";
  return (
    <section className="rounded-2xl border border-border bg-surface p-4">
      <h2 className="text-base font-semibold text-ink">Convidar cliente para o sistema</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Para cliente que você cadastrou (site/loja já feito). Ele recebe o convite, cria a própria
        senha e entra com tudo já vinculado à conta dele. Você nunca cria senha por ele.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <input className={campo} placeholder="Nome do cliente" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <input className={campo} placeholder="E-mail do cliente" inputMode="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
      </div>
      <button
        type="button"
        disabled={pending}
        className="mt-4 min-h-12 w-full rounded-xl bg-navy px-4 font-semibold text-white disabled:opacity-60 sm:w-auto"
        onClick={() =>
          start(async () => {
            setMsg(null);
            setLink(null);
            const r = await criarConviteClienteAction(f);
            if (r.success && r.data) {
              setLink(r.data.link);
              setMsg(
                r.data.emailEnviado
                  ? "Convite enviado por e-mail. Se preferir, mande também o link abaixo pelo WhatsApp:"
                  : "Convite criado. O e-mail automático não saiu — envie o link abaixo para o cliente (WhatsApp etc.):",
              );
            } else if (!r.success) {
              setMsg(r.error);
            }
          })
        }
      >
        {pending ? "Criando convite..." : "Enviar convite"}
      </button>
      {msg ? <p className="mt-3 text-sm text-ink">{msg}</p> : null}
      {link ? (
        <p className="mt-2 break-all rounded-xl bg-surface p-3 text-sm text-ink">
          <a href={link} className="underline">{link}</a>
        </p>
      ) : null}
    </section>
  );
}
