"use client";

import { PasswordField } from "@/components/ui/PasswordField";
import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Button from "@/components/ui/Button";
import { signUpAction } from "@/actions/auth";
import { authHref, safeInternalPath } from "@/lib/auth/redirect";

/** Cadastro com aceite de termos e retorno automático para a página de origem. */
export default function CadastroForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnTo = safeInternalPath(searchParams.get("redirecionar"), "");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(null);
    if (returnTo) formData.set("redirecionar", returnTo);
    startTransition(async () => {
      const result = await signUpAction(formData);
      if (result.success) {
        setSuccess(true);
        // Volta para onde a pessoa estava (briefing, loja, checkout...).
        // Se o e-mail ainda precisa de confirmação, o login mantém o destino.
        setTimeout(() => router.push(returnTo || "/conta"), 1200);
      } else {
        setError(result.error);
      }
    });
  }

  if (success) {
    return (
      <p role="status" className="text-sm text-status-success">
        Conta criada! {returnTo ? "Voltando para onde você estava..." : "Entrando na sua conta..."} Se pedirmos
        confirmação por e-mail, confirme e entre — você volta para a mesma página.
      </p>
    );
  }

  return (
    <form action={handleSubmit} className="flex flex-col gap-4">
      <div>
        <label htmlFor="fullName" className="text-sm font-medium text-ink">Nome completo</label>
        <input id="fullName" name="fullName" type="text" required autoComplete="name" className="mt-2 w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-navy" />
      </div>
      <div>
        <label htmlFor="email" className="text-sm font-medium text-ink">E-mail</label>
        <input id="email" name="email" type="email" required autoComplete="email" className="mt-2 w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-navy" />
      </div>
      <div>
        <label htmlFor="password" className="text-sm font-medium text-ink">Senha</label>
        <PasswordField id="password" name="password" autoComplete="new-password" required minLength={8} />
      </div>
      <label className="flex items-start gap-2 text-xs leading-relaxed text-ink-soft">
        <input type="checkbox" name="termsAccepted" required className="mt-0.5 h-4 w-4 shrink-0 accent-[#173F82]" />
        <span>
          Li e aceito os{" "}
          <Link href="/termos" target="_blank" className="font-semibold text-navy hover:underline">
            Termos de Uso
          </Link>{" "}
          e a{" "}
          <Link href="/privacidade" target="_blank" className="font-semibold text-navy hover:underline">
            Política de Privacidade
          </Link>
          .
        </span>
      </label>
      {error && <p role="alert" className="text-sm text-status-danger">{error}</p>}
      <Button type="submit" disabled={isPending} className="mt-2 w-full">
        {isPending ? "Criando..." : "Criar conta"}
      </Button>
      <p className="text-center text-sm text-ink-soft">
        Já tem conta?{" "}
        <Link href={authHref("/login", returnTo)} className="font-semibold text-navy hover:underline">
          Entrar
        </Link>
      </p>
    </form>
  );
}
