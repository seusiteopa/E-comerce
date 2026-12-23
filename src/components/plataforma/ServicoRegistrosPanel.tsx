"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  addAccessRecordAction,
  addCalendarItemAction,
  setAccessRecordStatusAction,
  setCalendarItemStatusAction,
  setRobotStateAction,
} from "@/actions/plataforma/servico-registros";
import {
  ACESSO_PROVEDOR_LABEL,
  ACESSO_STATUS_LABEL,
  CALENDARIO_STATUS_LABEL,
  CALENDARIO_TIPO_LABEL,
  ROBO_ESTADO_LABEL,
} from "@/lib/billing/contratacao";

export interface RegistrosInfo {
  projectId: string;
  kind: string;
  calendar: { id: string; scheduledFor: string; itemType: string; channel: string | null; title: string; status: string }[];
  accesses: { id: string; provider: string; accountLabel: string; accessRole: string | null; status: string }[];
  robot: { estado: string; intervaloMinutos: number | null; testadoEm: string | null; notaTeste: string | null } | null;
}

const input = "w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-navy";
const btn = "rounded-full bg-navy px-5 py-2 text-sm font-semibold text-white disabled:opacity-40";

/**
 * Registros da Etapa 3 no detalhe do briefing: calendário de publicação
 * (redes sociais), acessos autorizados sem senha (redes/anúncios/robô) e
 * estado honesto do robô (configurado/conectado/testado).
 */
export default function ServicoRegistrosPanel({ info }: { info: RegistrosInfo }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [cal, setCal] = useState({ scheduledFor: "", itemType: "post", channel: "", title: "", status: "planejado" });
  const [acc, setAcc] = useState({ provider: "meta_business", accountLabel: "", accessRole: "", status: "pendente" });
  const [robo, setRobo] = useState({
    estado: info.robot?.estado ?? "nao_configurado",
    intervalo: info.robot?.intervaloMinutos ? String(info.robot.intervaloMinutos) : "",
    nota: info.robot?.notaTeste ?? "",
  });

  function run(task: () => Promise<{ success: boolean; error?: string }>, ok: string) {
    setMessage(null);
    startTransition(async () => {
      const r = await task();
      if (r.success) {
        setMessage(ok);
        router.refresh();
      } else {
        setMessage(r.error ?? "Não foi possível concluir.");
      }
    });
  }

  const mostraCalendario = info.kind === "redes-sociais";
  const mostraAcessos = ["redes-sociais", "gestao-anuncios", "robo"].includes(info.kind);
  if (!mostraCalendario && !mostraAcessos && info.kind !== "robo") return null;

  return (
    <div className="flex flex-col gap-6">
      {mostraCalendario && (
        <section className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="text-base font-semibold text-ink">Calendário de publicação</h2>
          <p className="mt-1 text-sm text-ink-soft">
            O que será publicado (30 Stories, 16 posts e 12 Reels/Shorts por mês). O cliente vê este calendário no
            card dele.
          </p>
          {info.calendar.length > 0 ? (
            <ul className="mt-3 flex flex-col gap-2 text-sm text-ink">
              {info.calendar.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-medium">{new Date(`${c.scheduledFor}T12:00:00Z`).toLocaleDateString("pt-BR")}</span>
                  <span className="rounded-full bg-paper px-2 py-0.5 text-xs font-semibold">{CALENDARIO_TIPO_LABEL[c.itemType] ?? c.itemType}</span>
                  <span>{c.title}{c.channel ? ` · ${c.channel}` : ""}</span>
                  <select
                    aria-label={`Estado de ${c.title}`}
                    value={c.status}
                    disabled={isPending}
                    onChange={(e) => run(() => setCalendarItemStatusAction(c.id, e.target.value), "Calendário atualizado.")}
                    className="rounded-lg border border-line bg-surface px-2 py-1 text-xs"
                  >
                    {Object.entries(CALENDARIO_STATUS_LABEL).map(([v, l]) => (
                      <option key={v} value={v}>{l}</option>
                    ))}
                  </select>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-ink-soft">Nenhum item ainda. Acrescente o primeiro abaixo.</p>
          )}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-sm text-ink">Data<input type="date" className={`${input} mt-1`} value={cal.scheduledFor} onChange={(e) => setCal({ ...cal, scheduledFor: e.target.value })} /></label>
            <label className="text-sm text-ink">Tipo
              <select className={`${input} mt-1`} value={cal.itemType} onChange={(e) => setCal({ ...cal, itemType: e.target.value })}>
                {Object.entries(CALENDARIO_TIPO_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <label className="text-sm text-ink">Tema/título<input className={`${input} mt-1`} value={cal.title} onChange={(e) => setCal({ ...cal, title: e.target.value })} placeholder="Ex.: Bastidores da loja" maxLength={160} /></label>
            <label className="text-sm text-ink">Canal (opcional)<input className={`${input} mt-1`} value={cal.channel} onChange={(e) => setCal({ ...cal, channel: e.target.value })} placeholder="Ex.: Instagram" maxLength={60} /></label>
          </div>
          <button type="button" disabled={isPending || !cal.scheduledFor || !cal.title} onClick={() => run(() => addCalendarItemAction(info.projectId, cal), "Item acrescentado ao calendário.")} className={`${btn} mt-3`}>
            Acrescentar ao calendário
          </button>
        </section>
      )}

      {mostraAcessos && (
        <section className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="text-base font-semibold text-ink">Acessos autorizados (sem senha)</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Registro do acesso de gerente/editor/gestor autorizado pelo dono nas ferramentas oficiais. Senha de
            cliente nunca é pedida nem guardada.
          </p>
          {info.accesses.length > 0 ? (
            <ul className="mt-3 flex flex-col gap-2 text-sm text-ink">
              {info.accesses.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>{ACESSO_PROVEDOR_LABEL[a.provider] ?? a.provider} · {a.accountLabel}{a.accessRole ? ` · ${a.accessRole}` : ""}</span>
                  <select
                    aria-label={`Estado do acesso ${a.accountLabel}`}
                    value={a.status}
                    disabled={isPending}
                    onChange={(e) => run(() => setAccessRecordStatusAction(a.id, e.target.value), "Acesso atualizado.")}
                    className="rounded-lg border border-line bg-surface px-2 py-1 text-xs"
                  >
                    {Object.entries(ACESSO_STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-ink-soft">Nenhum acesso registrado ainda.</p>
          )}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-sm text-ink">Ferramenta
              <select className={`${input} mt-1`} value={acc.provider} onChange={(e) => setAcc({ ...acc, provider: e.target.value })}>
                {Object.entries(ACESSO_PROVEDOR_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <label className="text-sm text-ink">Conta/perfil<input className={`${input} mt-1`} value={acc.accountLabel} onChange={(e) => setAcc({ ...acc, accountLabel: e.target.value })} placeholder="Ex.: @minhaloja / conta 123456" maxLength={160} /></label>
            <label className="text-sm text-ink">Papel do acesso<input className={`${input} mt-1`} value={acc.accessRole} onChange={(e) => setAcc({ ...acc, accessRole: e.target.value })} placeholder="Ex.: gerente, editor, gestor" maxLength={60} /></label>
            <label className="text-sm text-ink">Estado
              <select className={`${input} mt-1`} value={acc.status} onChange={(e) => setAcc({ ...acc, status: e.target.value })}>
                {Object.entries(ACESSO_STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
          </div>
          <button type="button" disabled={isPending || !acc.accountLabel} onClick={() => run(() => addAccessRecordAction(info.projectId, acc), "Acesso registrado.")} className={`${btn} mt-3`}>
            Registrar acesso
          </button>
        </section>
      )}

      {info.kind === "robo" && (
        <section className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="text-base font-semibold text-ink">Estado do robô</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Configurado, conectado e testado são etapas separadas. Só marque “testado” depois de um teste real
            (comentário disparando o direct e/ou resposta no WhatsApp) e registre o que foi testado — o cliente vê
            esse estado no card, nunca “ativo” sem teste.
          </p>
          {info.robot?.testadoEm && (
            <p className="mt-2 text-sm text-ink">
              Último teste registrado: {new Date(info.robot.testadoEm).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}
              {info.robot.notaTeste ? ` — ${info.robot.notaTeste}` : ""}
            </p>
          )}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-sm text-ink">Estado
              <select className={`${input} mt-1`} value={robo.estado} onChange={(e) => setRobo({ ...robo, estado: e.target.value })}>
                {Object.entries(ROBO_ESTADO_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <label className="text-sm text-ink">Intervalo mínimo por pessoa (minutos, anti-spam)
              <input className={`${input} mt-1`} value={robo.intervalo} onChange={(e) => setRobo({ ...robo, intervalo: e.target.value })} placeholder="Ex.: 60" inputMode="numeric" />
            </label>
            <label className="text-sm text-ink sm:col-span-2">Registro do teste real (obrigatório para “testado”)
              <textarea className={`${input} mt-1`} rows={2} value={robo.nota} onChange={(e) => setRobo({ ...robo, nota: e.target.value })} placeholder="Ex.: comentei no Reel de teste e recebi o direct; WhatsApp respondeu a palavra-chave." maxLength={500} />
            </label>
          </div>
          <button
            type="button"
            disabled={isPending}
            onClick={() =>
              run(
                () => setRobotStateAction(info.projectId, robo.estado, robo.intervalo.trim() ? Number(robo.intervalo) : null, robo.nota),
                "Estado do robô salvo."
              )
            }
            className={`${btn} mt-3`}
          >
            Salvar estado do robô
          </button>
        </section>
      )}
      {message && <p role="status" className="text-sm text-ink-soft">{message}</p>}
    </div>
  );
}
