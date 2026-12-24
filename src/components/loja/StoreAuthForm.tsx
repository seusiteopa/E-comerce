"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Button from "@/components/ui/Button";
import { PasswordField } from "@/components/ui/PasswordField";
import { loginAction, signUpAction, resendConfirmationAction } from "@/actions/auth";
import { requestClaimLinksAction } from "@/actions/loja-cliente";
import { EMAIL_NOT_CONFIRMED_MSG } from "@/lib/auth-messages";
import { useStoreBase } from "@/components/store/StoreLink";

/**
 * Entrar/criar conta de COMPRADOR desta loja. Não é a conta do sistema
 * Vecorion: aqui a pessoa só acompanha pedidos, downloads e rastreio
 * desta loja.
 */
export default function StoreAuthForm({
  storeName,
  nextPath,
}: {
  storeName: string;
  /** Destino depois de entrar (ex.: voltar ao resgate do pedido). */
  nextPath?: string;
}) {
  const router = useRouter();
  const base = useStoreBase();
  const [mode, setMode] = useState<"login" | "cadastro">("login");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState("");
  const [isPending, startTransition] = useTransition();

  const destination = nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
    ? nextPath
    : `${base}/minha-conta`;

  function handleSubmit(formData: FormData) {
    setError(null);
    setNotice(null);
    setPendingEmail(String(formData.get("email") ?? ""));
    formData.set("contexto", "loja");
    formData.set("redirecionar", destination);
    startTransition(async () => {
      const result = mode === "login" ? await loginAction(formData) : await signUpAction(formData);
      if (result.success) {
        if (mode === "cadastro") {
          setNotice("Conta criada nesta loja! Se pedirmos confirmação por e-mail, confirme e entre — você volta para cá.");
        }
        router.push(destination);
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  }

  function handleClaimRequest(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await requestClaimLinksAction(formData);
      if (result.success) {
        setNotice(
          "Se houver pedido de visitante com esse e-mail nesta loja, enviamos um link para vincular. Confira sua caixa de entrada."
        );
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex gap-1 rounded-full bg-paper p-1" role="tablist" aria-label="Entrar ou criar conta nesta loja">
        {(
          [
            { id: "login", label: "Já tenho conta" },
            { id: "cadastro", label: "Criar conta" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={mode === tab.id}
            onClick={() => setMode(tab.id)}
            className={`flex-1 rounded-full px-2 py-2 text-sm font-medium transition-colors ${
              mode === tab.id ? "bg-surface shadow-sm text-ink" : "text-ink-soft"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <form action={handleSubmit} className="flex flex-col gap-4">
        {mode === "cadastro" && (
          <div>
            <label htmlFor="fullName" className="text-sm font-medium text-ink">Nome completo</label>
            <input id="fullName" name="fullName" type="text" required autoComplete="name" className="mt-2 w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-navy" />
          </div>
        )}
        <div>
          <label htmlFor="email" className="text-sm font-medium text-ink">E-mail</label>
          <input id="email" name="email" type="email" required autoComplete="email" className="mt-2 w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-navy" />
        </div>
        <div>
          <label htmlFor="password" className="text-sm font-medium text-ink">Senha</label>
          <PasswordField
            id="password"
            name="password"
            autoComplete={mode === "cadastro" ? "new-password" : "current-password"}
            required
            minLength={mode === "cadastro" ? 8 : undefined}
          />
          {mode === "login" && (
            <Link href="/esqueci-senha" className="mt-2 inline-block text-xs font-semibold text-navy hover:underline">
              Esqueci minha senha
            </Link>
          )}
        </div>
        {mode === "cadastro" && (
          <label className="flex items-start gap-2 text-xs leading-relaxed text-ink-soft">
            <input type="checkbox" name="termsAccepted" required className="mt-0.5 h-4 w-4 shrink-0 accent-[#173F82]" />
            <span>
              Li e aceito os{" "}
              <Link href={`${base}/termos`} target="_blank" className="font-semibold text-navy hover:underline">Termos de Uso</Link>{" "}
              e a{" "}
              <Link href={`${base}/privacidade`} target="_blank" className="font-semibold text-navy hover:underline">Política de Privacidade</Link>.
            </span>
          </label>
        )}
        {error && <p role="alert" className="text-sm text-status-danger">{error}</p>}
        {error === EMAIL_NOT_CONFIRMED_MSG && pendingEmail && (
          <button
            type="button"
            className="text-left text-sm font-semibold text-navy hover:underline"
            onClick={async () => {
              const result = await resendConfirmationAction(pendingEmail);
              setNotice(result.success ? "Enviamos um novo e-mail de confirmação." : result.error);
            }}
          >
            Reenviar e-mail de confirmação
          </button>
        )}
        {notice && <p role="status" className="text-sm text-status-success">{notice}</p>}
        <Button type="submit" disabled={isPending} className="mt-2 w-full">
          {isPending ? "Aguarde..." : mode === "login" ? `Entrar na ${storeName}` : `Criar conta na ${storeName}`}
        </Button>
      </form>

      <div className="border-t border-line pt-5">
        <p className="text-sm font-medium text-ink">Comprou como visitante?</p>
        <p className="mt-1 text-xs leading-relaxed text-ink-soft">
          Informe o e-mail da compra e enviamos um link para vincular o pedido à sua conta desta loja.
        </p>
        <form action={handleClaimRequest} className="mt-3 flex gap-2">
          <input
            name="email"
            type="email"
            required
            placeholder="E-mail da compra"
            aria-label="E-mail da compra"
            className="min-w-0 flex-1 rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-navy"
          />
          <Button type="submit" variant="secondary" disabled={isPending}>
            Enviar link
          </Button>
        </form>
      </div>
    </div>
  );
}
