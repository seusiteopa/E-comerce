"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import Button from "@/components/ui/Button";
import { requestPasswordResetAction } from "@/actions/senha";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function submit() {
    setError(null);
    startTransition(async () => {
      const r = await requestPasswordResetAction(email);
      if (r.success) setSent(true);
      else setError(r.error);
    });
  }

  if (sent) {
    return (
      <div role="status" className="mt-8 flex flex-col gap-3 text-sm text-ink">
        <p className="font-semibold">Verifique o seu e-mail.</p>
        <p>Se existir uma conta com <strong>{email}</strong>, enviamos um link para criar uma nova senha. Ele vale por pouco tempo. Olhe também a caixa de spam.</p>
        <Link href="/login" className="font-semibold text-navy hover:underline">Voltar para o login</Link>
      </div>
    );
  }

  return (
    <div className="mt-8 flex flex-col gap-4">
      <p className="text-sm text-ink-soft">Informe o e-mail da sua conta. Enviaremos um link para você criar uma nova senha.</p>
      <div>
        <label htmlFor="email" className="text-sm font-medium text-ink">E-mail</label>
        <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-2 w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-navy" />
      </div>
      {error && <p role="alert" className="text-sm text-status-danger">{error}</p>}
      <Button type="button" onClick={submit} disabled={isPending || !email} className="w-full">{isPending ? "Enviando..." : "Enviar link"}</Button>
      <Link href="/login" className="text-center text-sm font-semibold text-navy hover:underline">Voltar para o login</Link>
    </div>
  );
}
