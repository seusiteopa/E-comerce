"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveReguaAction } from "@/actions/plataforma/regua-analytics";
import type { ReguaStep } from "@/lib/billing/assinaturas";
import type { ReguaSettings } from "@/lib/billing/regua-service";

const inputClass = "w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-navy";

/**
 * Régua de cobrança configurável (Etapa 4): ligar/desligar, canais,
 * prazos e textos de cada passo. Desligada por padrão — nada é enviado
 * sem Fabricio ligar aqui. Placeholders: {nome} {servico} {valor}
 * {vencimento} {link}.
 */
export default function ReguaCobrancaForm({ settings, steps }: { settings: ReguaSettings; steps: ReguaStep[] }) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(settings.enabled);
  const [emailEnabled, setEmailEnabled] = useState(settings.email_enabled);
  const [whatsappEnabled, setWhatsappEnabled] = useState(settings.whatsapp_enabled);
  const [graceDays, setGraceDays] = useState(String(settings.grace_days));
  const [suspendAfterDays, setSuspendAfterDays] = useState(String(settings.suspend_after_days));
  const [passos, setPassos] = useState(steps);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function atualizar(key: string, patch: Partial<ReguaStep>) {
    setPassos((atual) => atual.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  }

  function salvar() {
    setMsg(null);
    setError(null);
    startTransition(async () => {
      const r = await saveReguaAction({
        enabled, emailEnabled, whatsappEnabled,
        graceDays: Number(graceDays), suspendAfterDays: Number(suspendAfterDays),
        steps: passos.map((s) => ({
          key: s.key, offsetDays: s.offset_days, enabled: s.enabled,
          emailSubject: s.email_subject, emailTemplate: s.email_template, whatsappTemplate: s.whatsapp_template,
        })),
      });
      if (!r.success) return setError(r.error);
      setMsg(enabled ? "Régua salva e LIGADA: os avisos passam a sair na rotina diária." : "Régua salva e desligada: nada é enviado.");
      router.refresh();
    });
  }

  return (
    <section className="flex flex-col gap-5 rounded-3xl border border-line bg-surface p-5 sm:p-6" aria-label="Régua de cobrança">
      <div>
        <h2 className="text-lg font-semibold text-ink">Régua de cobrança (WhatsApp e e-mail)</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Aviso antes do vencimento, fim do 1º mês com 90% OFF, vencimento, atraso, suspensão e reativação.
          Textos aceitam {"{nome}"} {"{servico}"} {"{valor}"} {"{vencimento}"} {"{link}"}. Prazo em dias em relação
          ao vencimento (negativo = antes). <strong>Nada é enviado enquanto a régua estiver desligada.</strong>
        </p>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-ink">
        <label className="flex items-center gap-2 font-semibold">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="h-4 w-4 accent-navy" />
          Régua ligada
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={emailEnabled} onChange={(e) => setEmailEnabled(e.target.checked)} className="h-4 w-4 accent-navy" />
          E-mail
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={whatsappEnabled} onChange={(e) => setWhatsappEnabled(e.target.checked)} className="h-4 w-4 accent-navy" />
          WhatsApp
        </label>
        <label className="flex items-center gap-2">
          Tolerância (dias)
          <input type="number" min={0} max={30} value={graceDays} onChange={(e) => setGraceDays(e.target.value)} className="w-20 rounded-xl border border-line px-2 py-1.5" />
        </label>
        <label className="flex items-center gap-2">
          Suspender após (dias de atraso)
          <input type="number" min={1} max={90} value={suspendAfterDays} onChange={(e) => setSuspendAfterDays(e.target.value)} className="w-20 rounded-xl border border-line px-2 py-1.5" />
        </label>
      </div>

      {passos.map((s) => (
        <fieldset key={s.key} className="rounded-2xl bg-paper p-4">
          <legend className="px-1 text-sm font-semibold text-ink">{s.label}</legend>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={s.enabled} onChange={(e) => atualizar(s.key, { enabled: e.target.checked })} className="h-4 w-4 accent-navy" />
              Passo ativo
            </label>
            {s.key !== "reativacao" && (
              <label className="flex items-center gap-2">
                Dias em relação ao vencimento
                <input
                  type="number" min={-30} max={90} value={s.offset_days}
                  onChange={(e) => atualizar(s.key, { offset_days: Number(e.target.value) })}
                  className="w-20 rounded-xl border border-line bg-surface px-2 py-1.5"
                />
              </label>
            )}
          </div>
          <div className="mt-3 grid gap-3 lg:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs font-medium text-ink-soft">
              Assunto do e-mail
              <input value={s.email_subject} onChange={(e) => atualizar(s.key, { email_subject: e.target.value })} className={inputClass} />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-ink-soft lg:row-span-2">
              Texto do WhatsApp
              <textarea value={s.whatsapp_template} onChange={(e) => atualizar(s.key, { whatsapp_template: e.target.value })} rows={4} className={inputClass} />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-ink-soft">
              Texto do e-mail
              <textarea value={s.email_template} onChange={(e) => atualizar(s.key, { email_template: e.target.value })} rows={3} className={inputClass} />
            </label>
          </div>
        </fieldset>
      ))}

      {error && <p role="alert" className="text-sm text-status-danger">{error}</p>}
      {msg && <p role="status" className="text-sm font-semibold text-status-success">{msg}</p>}
      <button
        type="button" onClick={salvar} disabled={isPending}
        className="self-start rounded-full bg-navy px-6 py-3 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:opacity-90 disabled:opacity-50"
      >
        {isPending ? "Salvando..." : "Salvar régua"}
      </button>
      <p className="text-xs leading-relaxed text-ink-soft">
        WhatsApp automático precisa de provedor configurado no servidor (WHATSAPP_API_URL e WHATSAPP_API_TOKEN).
        Sem provedor, os avisos de WhatsApp ficam na fila abaixo com link para enviar manualmente — nunca são
        marcados como enviados sem ter saído.
      </p>
    </section>
  );
}
