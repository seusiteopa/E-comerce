"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import { PasswordField } from "@/components/ui/PasswordField";
import { updatePasswordAction } from "@/actions/senha";

export default function ResetPasswordForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [isPending, startTransition] = useTransition();

  function submit(formData: FormData) {
    setError(null);
    const password = String(formData.get("nova-senha") ?? "");
    const confirm = String(formData.get("confirmar-senha") ?? "");
    if (password !== confirm) return setError("As senhas não são iguais.");
    startTransition(async () => {
      const r = await updatePasswordAction(password);
      if (r.success) {
        setDone(true);
        setTimeout(() => router.push("/conta"), 1500);
      } else {
        setError(r.error);
      }
    });
  }

  if (done) return <p role="status" className="mt-8 text-sm font-semibold text-ink">Senha alterada! Levando você para a sua conta...</p>;

  return (
    <form action={submit} className="mt-8 flex flex-col gap-4">
      <div>
        <label htmlFor="nova-senha" className="text-sm font-medium text-ink">Nova senha</label>
        <PasswordField id="nova-senha" name="nova-senha" autoComplete="new-password" required minLength={8} />
      </div>
      <div>
        <label htmlFor="confirmar-senha" className="text-sm font-medium text-ink">Repita a nova senha</label>
        <PasswordField id="confirmar-senha" name="confirmar-senha" autoComplete="new-password" required minLength={8} />
      </div>
      {error && <p role="alert" className="text-sm text-status-danger">{error}</p>}
      <Button type="submit" disabled={isPending} className="w-full">{isPending ? "Salvando..." : "Salvar nova senha"}</Button>
    </form>
  );
}
