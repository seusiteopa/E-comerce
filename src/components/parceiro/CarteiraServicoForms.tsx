"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import {
  addAccessRecordAsPartnerAction,
  addCalendarItemAsPartnerAction,
} from "@/actions/parceiro/servicos";

const inputClass =
  "rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-navy";

/** Agência agenda no calendário de redes sociais do cliente da carteira. */
export function CalendarioAgenciaForm({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [date, setDate] = useState("");
  const [type, setType] = useState<"story" | "post" | "reel" | "outro">("post");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        setMessage(null);
        startTransition(async () => {
          const r = await addCalendarItemAsPartnerAction({
            projectId,
            scheduledFor: date,
            itemType: type,
            title,
          });
          if (r.success) {
            setTitle("");
            setMessage("Item agendado no calendário do cliente.");
            router.refresh();
          } else setMessage(r.error);
        });
      }}
    >
      <label className="flex flex-col gap-1 text-xs font-medium text-ink-soft">
        Data
        <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-ink-soft">
        Tipo
        <select value={type} onChange={(e) => setType(e.target.value as typeof type)} className={inputClass}>
          <option value="story">Story</option>
          <option value="post">Post</option>
          <option value="reel">Reel/Shorts</option>
          <option value="outro">Outro</option>
        </select>
      </label>
      <label className="flex min-w-44 flex-1 flex-col gap-1 text-xs font-medium text-ink-soft">
        Título
        <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Reel do produto novo" className={inputClass} />
      </label>
      <Button type="submit" disabled={pending}>
        {pending ? "Agendando..." : "Agendar"}
      </Button>
      {message && (
        <p role="status" className="w-full text-xs text-ink-soft">
          {message}
        </p>
      )}
    </form>
  );
}

/** Agência registra acesso autorizado pelo cliente (sem senha, nunca). */
export function AcessoAgenciaForm({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [provider, setProvider] = useState("meta_business");
  const [label, setLabel] = useState("");
  const [role, setRole] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        setMessage(null);
        startTransition(async () => {
          const r = await addAccessRecordAsPartnerAction({
            projectId,
            provider,
            accountLabel: label,
            accessRole: role,
          });
          if (r.success) {
            setLabel("");
            setRole("");
            setMessage("Acesso registrado como pendente de confirmação.");
            router.refresh();
          } else setMessage(r.error);
        });
      }}
    >
      <label className="flex flex-col gap-1 text-xs font-medium text-ink-soft">
        Plataforma
        <select value={provider} onChange={(e) => setProvider(e.target.value)} className={inputClass}>
          <option value="meta_business">Meta Business Suite</option>
          <option value="instagram">Instagram</option>
          <option value="whatsapp">WhatsApp</option>
          <option value="youtube">YouTube Studio</option>
          <option value="google_maps">Google/Maps</option>
          <option value="google_ads">Google Ads</option>
          <option value="meta_ads">Meta Ads</option>
        </select>
      </label>
      <label className="flex min-w-44 flex-1 flex-col gap-1 text-xs font-medium text-ink-soft">
        Conta autorizada
        <input required value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ex.: @lojadocliente" className={inputClass} />
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-ink-soft">
        Papel
        <input value={role} onChange={(e) => setRole(e.target.value)} placeholder="gerente, editor..." className={inputClass} />
      </label>
      <Button type="submit" disabled={pending}>
        {pending ? "Registrando..." : "Registrar acesso"}
      </Button>
      <p className="w-full text-xs text-ink-soft">
        Só o registro do acesso autorizado pelo dono — nunca peça nem guarde a senha do cliente.
      </p>
      {message && (
        <p role="status" className="w-full text-xs text-ink-soft">
          {message}
        </p>
      )}
    </form>
  );
}
