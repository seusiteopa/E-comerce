"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  assignClientToPartnerAction,
  createPartnerAction,
  setCommissionPercentAction,
  setPartnerStatusAction,
  syncCommissionAction,
  unassignClientAction,
} from "@/actions/plataforma/parceiros";
import Button from "@/components/ui/Button";
import ExtratoComissao, { type ExtratoLancamento } from "@/components/parceiro/ExtratoComissao";

export interface AgenciaAdmin {
  id: string;
  name: string;
  status: string;
  commissionPercent: number | null;
}

export interface ClienteAdmin {
  id: string;
  name: string;
  email: string;
  /** Resumo do que o cliente tem (lojas/serviços), para priorizar a distribuição. */
  resumo: string;
  partnerId: string | null;
  vinculoStatus: string | null;
}

const inputClass =
  "rounded-xl border border-line bg-surface px-4 py-3 text-sm text-ink outline-none focus:border-navy";
const selectClass =
  "rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-navy";

const STATUS_VINCULO: Record<string, string> = {
  autorizado: "autorizado pelo cliente",
  aguardando_autorizacao: "aguardando autorização do cliente",
  revogado: "autorização revogada",
};

/**
 * Admin de agências (Etapa 6): todas as agências, carteiras e clientes sem
 * agência aguardando distribuição manual. Percentual de comissão
 * configurável (geral ou por agência; vazio = a definir) e extrato geral
 * com marcação de pago — sem pagamento automático.
 */
export default function PartnersAdmin({
  partners,
  clientes,
  percentualGeral,
  lancamentos,
}: {
  partners: AgenciaAdmin[];
  clientes: ClienteAdmin[];
  percentualGeral: number | null;
  lancamentos: ExtratoLancamento[];
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busca, setBusca] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const semAgencia = useMemo(
    () =>
      clientes.filter(
        (c) =>
          !c.partnerId &&
          `${c.name} ${c.email}`.toLowerCase().includes(busca.trim().toLowerCase()),
      ),
    [clientes, busca],
  );

  function run(task: () => Promise<{ success: boolean; error?: string }>, ok: string) {
    setMessage(null);
    startTransition(async () => {
      const r = await task();
      if (r.success) {
        setMessage(ok);
        router.refresh();
      } else setMessage(r.error ?? "Não foi possível concluir.");
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {message && (
        <p role="status" className="rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-ink">
          {message}
        </p>
      )}

      <section className="card-tech flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-base font-semibold text-ink">Comissão das agências</h2>
        <p className="text-sm leading-relaxed text-ink-soft">
          Percentual recorrente sobre as assinaturas e vendas dos clientes da carteira enquanto
          estiverem ativos. Defina o percentual geral aqui e, se quiser, um percentual próprio por
          agência abaixo. Enquanto estiver vazio, fica &ldquo;a definir&rdquo; e nada é calculado.
          O pagamento é por fora do sistema; o extrato só registra.
        </p>
        <PercentForm
          label="Percentual geral (%)"
          valorInicial={percentualGeral}
          pending={pending}
          onSave={(percent) =>
            run(
              () => setCommissionPercentAction({ partnerId: null, percent }),
              percent === "" ? "Percentual geral apagado (a definir)." : "Percentual geral salvo e extrato recalculado.",
            )
          }
        />
        <div>
          <Button
            type="button"
            variant="secondary"
            disabled={pending}
            onClick={() =>
              run(async () => {
                const r = await syncCommissionAction(null);
                return r.success
                  ? { success: true }
                  : { success: false, error: r.error };
              }, "Extrato recalculado a partir dos pagamentos e vendas das carteiras.")
            }
          >
            Recalcular extrato agora
          </Button>
        </div>
      </section>

      <section className="card-tech flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-base font-semibold text-ink">Nova agência</h2>
        <p className="text-sm text-ink-soft">
          Informe o nome da agência e o e-mail de quem já tem conta na Vecorion. Depois, distribua
          os clientes para a carteira dela aqui embaixo — nada é automático por link.
        </p>
        <label className="flex flex-col gap-1 text-xs font-medium text-ink-soft">
          Nome da agência
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome da agência" className={inputClass} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-ink-soft">
          E-mail do responsável
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-mail do responsável" className={inputClass} />
        </label>
        <div>
          <Button
            type="button"
            disabled={pending || !name || !email}
            onClick={() =>
              run(async () => {
                const r = await createPartnerAction({ name, ownerEmail: email });
                if (r.success) {
                  setName("");
                  setEmail("");
                }
                return r;
              }, "Agência cadastrada.")
            }
          >
            Cadastrar agência
          </Button>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-ink">Agências e carteiras</h2>
        {partners.length === 0 && (
          <p className="rounded-2xl border border-dashed border-line bg-surface p-5 text-sm text-ink-soft">
            Nenhuma agência cadastrada ainda. Cadastre a primeira acima para começar a distribuir
            clientes.
          </p>
        )}
        {partners.map((p) => {
          const carteira = clientes.filter((c) => c.partnerId === p.id);
          return (
            <article key={p.id} className="card-tech rounded-2xl border border-line bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold text-ink">
                  {p.name}{" "}
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${p.status === "ativo" ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}>
                    {p.status}
                  </span>
                </h3>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={pending}
                  onClick={() =>
                    run(
                      () => setPartnerStatusAction(p.id, p.status === "ativo" ? "suspenso" : "ativo"),
                      p.status === "ativo"
                        ? "Agência suspensa: o acesso às lojas da carteira foi retirado."
                        : "Agência reativada.",
                    )
                  }
                >
                  {p.status === "ativo" ? "Suspender" : "Reativar"}
                </Button>
              </div>
              <div className="mt-3">
                <PercentForm
                  label={`Percentual próprio da ${p.name} (%) — vazio usa o geral`}
                  valorInicial={p.commissionPercent}
                  pending={pending}
                  onSave={(percent) =>
                    run(
                      () => setCommissionPercentAction({ partnerId: p.id, percent }),
                      percent === ""
                        ? "Percentual próprio apagado; vale o geral."
                        : "Percentual da agência salvo e extrato recalculado.",
                    )
                  }
                />
              </div>
              <h4 className="mt-4 text-sm font-semibold text-ink">
                Carteira ({carteira.length} {carteira.length === 1 ? "cliente" : "clientes"})
              </h4>
              {carteira.length === 0 ? (
                <p className="mt-1 text-sm text-ink-soft">Nenhum cliente distribuído para esta agência ainda.</p>
              ) : (
                <ul className="mt-2 flex flex-col divide-y divide-line">
                  {carteira.map((c) => (
                    <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <span className="text-sm text-ink">
                        {c.name}{" "}
                        <span className="text-ink-soft">
                          {c.email} · {c.resumo} ·{" "}
                          {STATUS_VINCULO[c.vinculoStatus ?? ""] ?? c.vinculoStatus}
                        </span>
                      </span>
                      <span className="flex flex-wrap items-center gap-2">
                        <RedistribuirSelect
                          cliente={c}
                          partners={partners.filter((o) => o.id !== p.id)}
                          pending={pending}
                          onAssign={(partnerId) =>
                            run(
                              () => assignClientToPartnerAction({ clientUserId: c.id, partnerId }),
                              "Cliente redistribuído. Ele precisa autorizar a nova agência na conta dele.",
                            )
                          }
                        />
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() =>
                            run(
                              () => unassignClientAction(c.id),
                              "Cliente retirado da carteira e acesso da agência removido.",
                            )
                          }
                          className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:border-red-300 disabled:opacity-50"
                        >
                          Retirar da carteira
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          );
        })}
      </section>

      <section className="card-tech rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-base font-semibold text-ink">
          Clientes sem agência aguardando distribuição ({clientes.filter((c) => !c.partnerId).length})
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">
          O cliente se registra sozinho, com a conta dele. Você distribui manualmente para qual
          agência cada cliente vai; depois ele autoriza o acesso em Minha agência, na conta dele.
        </p>
        <label className="mt-3 flex flex-col gap-1 text-xs font-medium text-ink-soft">
          Buscar cliente
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Nome ou e-mail"
            className={inputClass}
          />
        </label>
        {semAgencia.length === 0 ? (
          <p className="mt-3 text-sm text-ink-soft">
            {busca ? "Nenhum cliente sem agência com essa busca." : "Todos os clientes já têm agência."}
          </p>
        ) : (
          <ul className="mt-2 flex flex-col divide-y divide-line">
            {semAgencia.slice(0, 100).map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="text-sm text-ink">
                  {c.name}{" "}
                  <span className="text-ink-soft">
                    {c.email} · {c.resumo}
                  </span>
                </span>
                <RedistribuirSelect
                  cliente={c}
                  partners={partners}
                  pending={pending}
                  rotulo="Distribuir para..."
                  onAssign={(partnerId) =>
                    run(
                      () => assignClientToPartnerAction({ clientUserId: c.id, partnerId }),
                      "Cliente distribuído. Ele autoriza o acesso em Minha agência, na conta dele.",
                    )
                  }
                />
              </li>
            ))}
          </ul>
        )}
        {semAgencia.length > 100 && (
          <p className="mt-2 text-xs text-ink-soft">
            Mostrando os primeiros 100 — use a busca para encontrar um cliente específico.
          </p>
        )}
      </section>

      <section>
        <h2 className="text-lg font-semibold text-ink">Extrato de comissão (todas as agências)</h2>
        <p className="mt-1 text-sm text-ink-soft">
          O que gerou, quanto, período e status, por agência e por cliente. Marque como pago depois
          de pagar por fora — nada é pago automaticamente.
        </p>
        <div className="mt-4">
          <ExtratoComissao lancamentos={lancamentos} percentual={percentualGeral} admin mostrarAgencia />
        </div>
      </section>
    </div>
  );
}

function PercentForm({
  label,
  valorInicial,
  pending,
  onSave,
}: {
  label: string;
  valorInicial: number | null;
  pending: boolean;
  onSave: (percent: string) => void;
}) {
  const [valor, setValor] = useState(valorInicial === null ? "" : String(valorInicial).replace(".", ","));
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(valor.trim());
      }}
    >
      <label className="flex flex-col gap-1 text-xs font-medium text-ink-soft">
        {label}
        <input
          inputMode="decimal"
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          placeholder="A definir"
          className="w-36 rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-navy"
        />
      </label>
      <Button type="submit" variant="secondary" disabled={pending}>
        Salvar percentual
      </Button>
      {valorInicial === null && <span className="text-xs text-ink-soft">Hoje: a definir (sem cálculo)</span>}
    </form>
  );
}

function RedistribuirSelect({
  cliente,
  partners,
  pending,
  rotulo = "Redistribuir para...",
  onAssign,
}: {
  cliente: ClienteAdmin;
  partners: AgenciaAdmin[];
  pending: boolean;
  rotulo?: string;
  onAssign: (partnerId: string) => void;
}) {
  const [partnerId, setPartnerId] = useState("");
  if (partners.length === 0) return null;
  return (
    <span className="flex items-center gap-2">
      <label className="sr-only" htmlFor={`distribuir-${cliente.id}`}>
        Agência para {cliente.name}
      </label>
      <select
        id={`distribuir-${cliente.id}`}
        value={partnerId}
        onChange={(e) => setPartnerId(e.target.value)}
        className={selectClass}
      >
        <option value="">{rotulo}</option>
        {partners.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      <Button type="button" variant="secondary" disabled={pending || !partnerId} onClick={() => onAssign(partnerId)}>
        Salvar
      </Button>
    </span>
  );
}
