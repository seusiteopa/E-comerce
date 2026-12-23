"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Globe, Play, Smartphone } from "lucide-react";
import {
  informarDominioAction,
  solicitarApkAction,
  solicitarPlayStoreAction,
  transformarEmAppAction,
} from "@/actions/conta/aplicativos";
import { checkServicePaymentAction, type PixContratacao } from "@/actions/conta/servico-pagamento";
import PagarAssinatura from "@/components/conta/PagarAssinatura";
import IconeAppEditor from "@/components/conta/IconeAppEditor";
import { formatarReais, primeiroMesCents } from "@/data/servicos";
import {
  APP_ESTADO_LABEL,
  APK_STATUS_LABEL,
  DOMINIO_STATUS_LABEL,
  PLAY_STORE_STATUS_LABEL,
  instrucoesDns,
  type AppEstado,
} from "@/lib/apps/aplicativos";

export interface AppResumo {
  id: string;
  slug: string;
  name: string;
  iconUrl: string | null;
  estado: AppEstado;
  apkStatus: string;
  apkUrl: string | null;
  playStoreStatus: string;
  playStoreUrl: string | null;
  assinatura: {
    id: string;
    monthlyCents: number;
    firstMonthCents: number;
    jaAutorizou: boolean;
  } | null;
}

export interface DominioResumo {
  atual: string | null;
  solicitado: string | null;
  status: string | null;
}

interface Props {
  storeId?: string;
  projectId?: string;
  nome: string;
  tipo: "loja" | "site";
  mensalCents: number | null;
  playStoreTaxaCents: number | null;
  app: AppResumo | null;
  dominio: DominioResumo;
}

const btnPrimario =
  "inline-flex items-center gap-2 rounded-full bg-ciano px-5 py-2.5 text-sm font-bold text-navy-deep transition hover:-translate-y-0.5 hover:opacity-90 disabled:opacity-40";
const btnSecundario =
  "inline-flex items-center gap-2 rounded-full border border-white/30 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10 disabled:opacity-40";

/**
 * Card "Transformar em aplicativo" (Etapa 5) no painel da loja/site:
 * assinatura mensal adicional por loja/site (90% OFF no 1º mês; valor a
 * definir = nada cobrado), PWA instalável com ícone/nome dela, pedido de
 * APK para baixar pelo navegador, Play Store opcional com taxa única e
 * domínio próprio com instruções DNS. Sem transferência em nenhum caso.
 */
export default function TransformarEmApp({ storeId, projectId, nome, tipo, mensalCents, playStoreTaxaCents, app, dominio }: Props) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pixPlayStore, setPixPlayStore] = useState<PixContratacao | null>(null);
  const [pixPago, setPixPago] = useState(false);
  const [copied, setCopied] = useState(false);
  const [dominioInput, setDominioInput] = useState(dominio.solicitado ?? "");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!pixPlayStore || pixPago) return;
    const timer = setInterval(async () => {
      const r = await checkServicePaymentAction(pixPlayStore.paymentId);
      if (r.success && r.data.pago) {
        setPixPago(true);
        router.refresh();
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [pixPlayStore, pixPago, router]);

  function run(fn: () => Promise<{ success: boolean; error?: string }>, ok: string) {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const r = await fn();
      if (!r.success) return setError(r.error ?? "Não foi possível agora. Tente novamente.");
      setMessage(ok);
      router.refresh();
    });
  }

  const estado = app?.estado;
  const appAtivo = estado === "ativo" || estado === "atrasado";
  const dominioExibido = dominio.solicitado ?? dominio.atual;

  return (
    <div className="dark-tech flex flex-col gap-4 overflow-hidden rounded-3xl p-5 text-white sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 font-mono-label text-xs uppercase text-ciano">
            <Smartphone size={15} aria-hidden="true" /> Aplicativo da {tipo === "loja" ? "loja" : "site"}
          </p>
          <h3 className="mt-1 text-lg font-semibold">Transformar em aplicativo</h3>
          <p className="mt-1 max-w-xl text-sm text-white/80">
            {nome} vira um aplicativo instalável no celular, com ícone e nome próprios, em tela cheia.
            É <strong className="text-ciano">mais uma assinatura mensal</strong> por {tipo}, separada da assinatura
            da {tipo} — quem tem mais de uma {tipo} pode assinar o app de cada uma que quiser.
          </p>
        </div>
        {app && (
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-ciano">
            {APP_ESTADO_LABEL[app.estado]}
          </span>
        )}
      </div>

      <p className="text-sm">
        {mensalCents ? (
          <>
            <strong className="text-ciano">
              1º mês {formatarReais(primeiroMesCents(mensalCents))} (90% OFF)
            </strong>{" "}
            · depois {formatarReais(mensalCents)}/mês no Pix Automático, na aba Minhas assinaturas.
          </>
        ) : (
          <>
            <strong className="text-ciano">Valor a definir</strong> — falar com a Vecorion. Você já pode registrar o
            pedido do aplicativo e nada é cobrado enquanto o valor não for definido.
          </>
        )}
      </p>

      {!app && (
        <div>
          <button
            type="button"
            disabled={isPending}
            onClick={() =>
              run(
                () => transformarEmAppAction({ storeId, projectId }),
                mensalCents
                  ? "Aplicativo registrado. Pague o 1º mês com 90% OFF para ativar."
                  : "Pedido registrado. Quando a Vecorion definir o valor, ele aparece aqui com 90% OFF no 1º mês."
              )
            }
            className={btnPrimario}
          >
            <Smartphone size={16} aria-hidden="true" /> Transformar em aplicativo
          </button>
        </div>
      )}

      {app && <IconeAppEditor appId={app.id} nome={nome} iconUrl={app.iconUrl} dark />}

      {app && estado === "aguardando_valor" && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-white/80">
            Pedido registrado. {mensalCents ? "O valor já foi definido — toque para ativar a assinatura." : "Nada é cobrado por enquanto."}
          </p>
          {mensalCents && (
            <button
              type="button"
              disabled={isPending}
              onClick={() =>
                run(() => transformarEmAppAction({ storeId, projectId }), "Assinatura do aplicativo criada. Pague o 1º mês com 90% OFF.")
              }
              className={btnPrimario}
            >
              Ativar assinatura do app
            </button>
          )}
        </div>
      )}

      {app && app.assinatura && (estado === "aguardando_pagamento" || estado === "atrasado" || estado === "suspenso") && (
        <div className="rounded-2xl bg-white/5 p-4 [&_p]:text-white [&_label]:text-white">
          <p className="mb-3 text-sm text-white/80">
            {estado === "aguardando_pagamento"
              ? "Pague o 1º mês com 90% OFF e autorize o Pix Automático no valor normal a partir do 2º mês."
              : estado === "suspenso"
                ? "Aplicativo suspenso por atraso. Pague a mensalidade para reativar — a loja/site segue no ar."
                : "Mensalidade do aplicativo atrasada. Pague para evitar a suspensão do app."}
          </p>
          <PagarAssinatura
            subscriptionId={app.assinatura.id}
            amountCents={estado === "aguardando_pagamento" ? app.assinatura.firstMonthCents : app.assinatura.monthlyCents}
            mensalCents={app.assinatura.monthlyCents}
            primeiroMes={estado === "aguardando_pagamento"}
            jaAutorizou={app.assinatura.jaAutorizou}
            rotulo={`Aplicativo — ${nome}`}
          />
        </div>
      )}

      {app && appAtivo && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            <Link href={`/app/${app.slug}`} className={btnPrimario}>
              <Smartphone size={16} aria-hidden="true" /> Abrir / instalar o aplicativo
            </Link>
            <Link href="/conta/assinaturas" className={btnSecundario}>
              Assinatura do app
            </Link>
          </div>

          {/* APK para baixar direto pelo navegador, sem Play Store */}
          <div className="rounded-2xl bg-white/5 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Download size={15} aria-hidden="true" /> APK para baixar pelo navegador
            </p>
            <p className="mt-1 text-sm text-white/80">
              {APK_STATUS_LABEL[app.apkStatus] ?? app.apkStatus}. O arquivo é gerado pela Vecorion e o link de
              download aparece aqui — sem precisar da Play Store.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {app.apkStatus === "pronto" && app.apkUrl ? (
                <a href={app.apkUrl} download className={btnPrimario}>
                  <Download size={16} aria-hidden="true" /> Baixar o APK
                </a>
              ) : (
                <button
                  type="button"
                  disabled={isPending || app.apkStatus === "solicitado" || app.apkStatus === "em_geracao"}
                  onClick={() => run(() => solicitarApkAction(app.id), "Pedido de APK registrado. A Vecorion vai gerar o arquivo.")}
                  className={btnSecundario}
                >
                  {app.apkStatus === "nao_solicitado" ? "Solicitar o APK" : "APK solicitado"}
                </button>
              )}
            </div>
          </div>

          {/* Play Store opcional: taxa única à parte, publicação manual */}
          <div className="rounded-2xl bg-white/5 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Play size={15} aria-hidden="true" /> Play Store (opcional)
            </p>
            <p className="mt-1 text-sm text-white/80">
              {PLAY_STORE_STATUS_LABEL[app.playStoreStatus] ?? app.playStoreStatus}.{" "}
              {playStoreTaxaCents
                ? `Taxa única de publicação de ${formatarReais(playStoreTaxaCents)}, paga à parte uma única vez; a Vecorion publica manualmente na conta de desenvolvedor dela e você segue pagando a assinatura mensal do app.`
                : "A taxa única de publicação ainda é valor a definir — você pode registrar o pedido e nada é cobrado por enquanto. A publicação é manual, na conta de desenvolvedor da Vecorion, e a assinatura mensal do app continua."}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {app.playStoreStatus === "publicado" && app.playStoreUrl ? (
                <a href={app.playStoreUrl} target="_blank" rel="noopener noreferrer" className={btnPrimario}>
                  <Play size={16} aria-hidden="true" /> Ver na Play Store
                </a>
              ) : ["solicitado", "em_publicacao"].includes(app.playStoreStatus) ? (
                <span className={btnSecundario}>Publicação em andamento</span>
              ) : (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    setError(null);
                    setMessage(null);
                    startTransition(async () => {
                      const r = await solicitarPlayStoreAction(app.id);
                      if (!r.success) return setError(r.error);
                      if (r.data) setPixPlayStore(r.data);
                      else setMessage("Pedido de Play Store registrado. Nada é cobrado enquanto a taxa estiver a definir.");
                      router.refresh();
                    });
                  }}
                  className={btnSecundario}
                >
                  {playStoreTaxaCents ? "Pagar a taxa e pedir a publicação" : "Registrar pedido da Play Store"}
                </button>
              )}
            </div>
            {pixPago && (
              <p role="status" className="mt-3 rounded-xl bg-status-success-bg px-4 py-3 text-sm font-semibold text-status-success">
                Taxa paga — pedido de publicação na Play Store registrado.
              </p>
            )}
            {pixPlayStore && !pixPago && (
              <div className="mt-3 flex flex-col items-start gap-3 rounded-2xl bg-white p-4 text-ink">
                <p className="text-sm font-semibold">
                  Taxa única da Play Store: {formatarReais(pixPlayStore.amountCents)} no Pix
                </p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`data:image/png;base64,${pixPlayStore.qrCodeBase64}`}
                  alt="QR Code Pix da taxa da Play Store"
                  className="h-44 w-44"
                />
                <button
                  type="button"
                  className="rounded-full border border-line px-4 py-2 text-sm font-semibold"
                  onClick={async () => {
                    await navigator.clipboard.writeText(pixPlayStore.qrCode).catch(() => undefined);
                    setCopied(true);
                  }}
                >
                  {copied ? "Código copiado" : "Copiar código Pix"}
                </button>
                <p className="text-xs text-ink-soft">A confirmação é automática nesta tela.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Domínio próprio */}
      <div className="rounded-2xl bg-white/5 p-4">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Globe size={15} aria-hidden="true" /> Domínio próprio da {tipo}
        </p>
        <p className="mt-1 text-sm text-white/80">
          Use o seu domínio (ex.: minhaloja.com.br) sem sair do sistema Vecorion: a {tipo} e as assinaturas
          continuam ativas aqui, e o endereço atual segue funcionando até a ativação.
          {dominio.status && dominioExibido && (
            <>
              {" "}
              <strong className="text-ciano">{dominioExibido}</strong> — {DOMINIO_STATUS_LABEL[dominio.status] ?? dominio.status}.
            </>
          )}
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="text-sm">
            Seu domínio
            <input
              value={dominioInput}
              onChange={(e) => setDominioInput(e.target.value)}
              placeholder="minhaloja.com.br"
              inputMode="url"
              autoComplete="off"
              className="mt-1 block w-64 rounded-xl border border-white/25 bg-navy-deep px-3 py-2 text-sm text-white outline-none placeholder:text-white/40 focus:border-ciano"
            />
          </label>
          <button
            type="button"
            disabled={isPending || !dominioInput.trim()}
            onClick={() =>
              run(
                () => informarDominioAction({ storeId, projectId, dominio: dominioInput }),
                "Domínio registrado. Faça o apontamento DNS abaixo e avise a Vecorion para ativar."
              )
            }
            className={btnSecundario}
          >
            Informar domínio
          </button>
        </div>
        {dominioExibido && dominio.status !== "ativo" && (
          <div className="mt-3 overflow-x-auto">
            <p className="text-sm font-semibold">Apontamento DNS (no site onde você comprou o domínio)</p>
            <table className="mt-2 w-full min-w-[420px] text-left text-xs text-white/85">
              <thead>
                <tr className="text-white/60">
                  <th className="py-1 pr-3 font-semibold">Tipo</th>
                  <th className="py-1 pr-3 font-semibold">Nome</th>
                  <th className="py-1 pr-3 font-semibold">Valor</th>
                  <th className="py-1 font-semibold">Para quê</th>
                </tr>
              </thead>
              <tbody>
                {instrucoesDns(dominioExibido).map((r) => (
                  <tr key={`${r.tipo}-${r.nome}`} className="border-t border-white/10">
                    <td className="py-1.5 pr-3 font-mono">{r.tipo}</td>
                    <td className="py-1.5 pr-3 font-mono">{r.nome}</td>
                    <td className="py-1.5 pr-3 font-mono">{r.valor}</td>
                    <td className="py-1.5">{r.observacao}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-white/70">
              Depois de apontar, a Vecorion adiciona o domínio no servidor, confirma o DNS e ativa o HTTPS.
              A propagação pode levar algumas horas. Sem transferência: a {tipo} continua dentro do sistema Vecorion.
            </p>
          </div>
        )}
      </div>

      {message && <p role="status" className="text-sm font-semibold text-ciano">{message}</p>}
      {error && <p role="alert" className="text-sm font-semibold text-status-danger">{error}</p>}
    </div>
  );
}
