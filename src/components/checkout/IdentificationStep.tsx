"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import Button from "@/components/ui/Button";
import { PasswordField } from "@/components/ui/PasswordField";
import { loginAction, signUpAction } from "@/actions/auth";

export interface GuestData {
  name: string;
  email: string;
  phone?: string;
}

/**
 * Identificação do checkout: visitante compra sem conta (padrão);
 * entrar/criar conta é opção, nunca bloqueio.
 */
export default function IdentificationStep({
  onContinue,
  hasPhysicalItem,
}: {
  onContinue: (guest?: GuestData) => void;
  hasPhysicalItem: boolean;
}) {
  const [mode, setMode] = useState<"visitante" | "login" | "cadastro">("visitante");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(null);
    if (mode === "visitante") {
      const name = String(formData.get("fullName") ?? "").trim();
      const email = String(formData.get("email") ?? "").trim();
      const phone = String(formData.get("phone") ?? "").trim();
      if (name.length < 2 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        setError("Informe seu nome e um e-mail válido para continuar.");
        return;
      }
      onContinue({ name, email, phone: phone || undefined });
      return;
    }
    // Identificação dentro da loja: conta de comprador desta loja, não do sistema.
    formData.set("contexto", "loja");
    startTransition(async () => {
      const result = mode === "login" ? await loginAction(formData) : await signUpAction(formData);
      if (result.success) {
        onContinue();
      } else {
        setError(result.error);
      }
    });
  }

  const tabs = [
    { id: "visitante" as const, label: "Comprar sem conta" },
    { id: "login" as const, label: "Já tenho conta" },
    { id: "cadastro" as const, label: "Criar conta" },
  ];

  return (
    <div className="rounded-2xl border border-line bg-surface p-6">
      <div className="flex gap-1 rounded-full bg-paper p-1" role="tablist" aria-label="Como finalizar a compra">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={mode === tab.id}
            onClick={() => setMode(tab.id)}
            className={`flex-1 rounded-full px-2 py-2 text-sm font-medium transition-colors ${mode === tab.id ? "bg-surface shadow-sm text-ink" : "text-ink-soft"}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <form action={handleSubmit} className="mt-6 flex flex-col gap-4">
        {(mode === "visitante" || mode === "cadastro") && (
          <Field id="fullName" label="Nome completo" type="text" autoComplete="name" />
        )}
        <Field id="email" label="E-mail" type="email" autoComplete="email" />
        {mode === "visitante" && (
          <Field id="phone" label="WhatsApp (opcional)" type="tel" autoComplete="tel" required={false} />
        )}
        {mode !== "visitante" && (
          <Field id="password" label="Senha" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} />
        )}
        {mode === "cadastro" && (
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
        )}

        {error && (
          <p role="alert" className="text-sm text-status-danger">
            {error}
          </p>
        )}

        <p className="text-xs text-ink-soft">
          {mode === "visitante"
            ? hasPhysicalItem
              ? "Sem criar conta: pedimos só nome, e-mail e o endereço de entrega. Você pode criar a conta depois da compra."
              : "Sem criar conta: o link de download vai para o e-mail informado. Você pode criar a conta depois da compra."
            : "Sua conta guarda pedidos, downloads, lojas, sites, assinaturas e dados em um só lugar."}
        </p>

        <Button type="submit" disabled={isPending} className="mt-2 w-full">
          {isPending ? "Enviando..." : "Continuar"}
        </Button>
      </form>
    </div>
  );
}

function Field({
  id,
  label,
  type,
  autoComplete,
  required = true,
}: {
  id: string;
  label: string;
  type: string;
  autoComplete: string;
  required?: boolean;
}) {
  if (type === "password") {
    return (
      <div>
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
        </label>
        <PasswordField id={id} name={id} autoComplete={autoComplete} required={required} />
      </div>
    );
  }
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <input
        id={id}
        name={id}
        type={type}
        required={required}
        autoComplete={autoComplete}
        className="mt-2 w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm text-ink outline-none focus:border-navy"
      />
    </div>
  );
}
