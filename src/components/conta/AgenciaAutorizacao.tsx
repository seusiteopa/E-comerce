"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import { autorizarAgenciaAction, revogarAgenciaAction } from "@/actions/conta/agencia";

/** Botões de autorização registrada da agência (Etapa 6), na conta do cliente. */
export default function AgenciaAutorizacao({ autorizado }: { autorizado: boolean }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(autorizar: boolean) {
    setMessage(null);
    startTransition(async () => {
      const r = autorizar ? await autorizarAgenciaAction() : await revogarAgenciaAction();
      if (r.success) {
        setMessage(
          autorizar
            ? "Pronto: você permitiu. A agência já pode construir, editar e atualizar sua loja, seu site e seus negócios dentro da Vecorion."
            : "Pronto: você revogou. A agência não acessa mais sua loja, seu site nem seus negócios.",
        );
        router.refresh();
      } else {
        setMessage(r.error);
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        {!autorizado && (
          <Button type="button" disabled={pending} onClick={() => run(true)}>
            {pending ? "Salvando..." : "Permitir agência Vecorion gerenciar meus negócios dentro da Vecorion"}
          </Button>
        )}
        {autorizado && (
          <Button type="button" variant="secondary" disabled={pending} onClick={() => run(false)}>
            {pending ? "Salvando..." : "Revogar: não permitir mais a agência gerenciar meus negócios"}
          </Button>
        )}
      </div>
      {message && (
        <p role="status" className="text-sm text-ink-soft">
          {message}
        </p>
      )}
    </div>
  );
}
