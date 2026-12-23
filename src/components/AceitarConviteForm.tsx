"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { aceitarConviteAction } from "@/actions/convite";
import { loginAction } from "@/actions/auth";

/** Cliente convidado cria a própria senha e entra com tudo vinculado. */
export default function AceitarConviteForm({ token, nomeInicial }: { token: string; nomeInicial: string }) {
  const router = useRouter();
  const [name, setName] = useState(nomeInicial);
  const [password, setPassword] = useState("");
  const [terms, setTerms] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const campo = "min-h-12 w-full rounded-xl border border-border bg-surface px-3 text-base text-ink";
  return (
    <div className="flex flex-col gap-3">
      <input className={campo} placeholder="Seu nome" value={name} onChange={(e) => setName(e.target.value)} />
      <input className={campo} placeholder="Crie sua senha (mínimo 8 caracteres)" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <label className="flex items-start gap-2 text-sm text-ink-soft">
        <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} className="mt-1 h-5 w-5" />
        Aceito os Termos de Uso e a Política de Privacidade.
      </label>
      <button
        type="button"
        disabled={pending}
        className="min-h-14 w-full rounded-xl bg-navy px-4 text-base font-semibold text-white disabled:opacity-60"
        onClick={() =>
          start(async () => {
            setMsg(null);
            const r = await aceitarConviteAction({ token, name, password, termsAccepted: terms });
            if (!r.success || !r.data) {
              setMsg(r.success ? "Não foi possível agora." : r.error);
              return;
            }
            const fd = new FormData();
            fd.set("email", r.data.email);
            fd.set("password", password);
            const login = await loginAction(fd);
            if (login.success) {
              router.push("/conta/agencia");
              router.refresh();
            } else {
              setMsg("Conta criada. Entre com seu e-mail e a senha que você acabou de criar.");
              router.push("/login");
            }
          })
        }
      >
        {pending ? "Criando sua conta..." : "Criar minha senha e entrar"}
      </button>
      {msg ? <p role="status" className="text-sm text-ink">{msg}</p> : null}
    </div>
  );
}
