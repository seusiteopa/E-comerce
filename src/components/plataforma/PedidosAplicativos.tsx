"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { setDomainStatusAction, updateAppRequestAction } from "@/actions/plataforma/aplicativos";
import { APK_STATUS_LABEL, DOMINIO_STATUS_LABEL, PLAY_STORE_STATUS_LABEL } from "@/lib/apps/aplicativos";

export interface PedidoApp {
  id: string;
  name: string;
  slug: string;
  tipo: string;
  cliente: string;
  estadoAssinatura: string;
  apkStatus: string;
  apkUrl: string | null;
  playStoreStatus: string;
  playStoreUrl: string | null;
  playStorePago: boolean;
}

export interface PedidoDominio {
  storeId?: string;
  projectId?: string;
  nome: string;
  dominio: string;
  status: string;
}

const input = "w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-navy";
const btn = "rounded-full bg-navy px-4 py-2 text-xs font-semibold text-white disabled:opacity-40";
const btnGhost = "rounded-full border border-line px-4 py-2 text-xs font-semibold text-ink disabled:opacity-40";

function LinhaApp({ pedido }: { pedido: PedidoApp }) {
  const router = useRouter();
  const [apkStatus, setApkStatus] = useState(pedido.apkStatus);
  const [apkUrl, setApkUrl] = useState(pedido.apkUrl ?? "");
  const [playStatus, setPlayStatus] = useState(pedido.playStoreStatus);
  const [playUrl, setPlayUrl] = useState(pedido.playStoreUrl ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function salvar() {
    setMessage(null);
    startTransition(async () => {
      const r = await updateAppRequestAction(pedido.id, {
        apkStatus,
        apkUrl,
        playStoreStatus: playStatus,
        playStoreUrl: playUrl,
      });
      setMessage(r.success ? "Pedido atualizado. O cliente já vê no card dele." : r.error ?? "Não foi possível salvar.");
      if (r.success) router.refresh();
    });
  }

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-line bg-paper p-4">
      <p className="text-sm font-semibold text-ink">
        {pedido.name}{" "}
        <span className="font-normal text-ink-soft">
          · {pedido.tipo} · {pedido.cliente} · assinatura: {pedido.estadoAssinatura} ·{" "}
          <Link href={`/app/${pedido.slug}`} className="font-semibold text-navy underline">
            /app/{pedido.slug}
          </Link>
        </span>
      </p>
      <p className="text-xs text-ink-soft">
        APK: {APK_STATUS_LABEL[pedido.apkStatus] ?? pedido.apkStatus} · Play Store:{" "}
        {PLAY_STORE_STATUS_LABEL[pedido.playStoreStatus] ?? pedido.playStoreStatus}
        {pedido.playStorePago ? " (taxa paga)" : ""}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm text-ink">
          Estado do APK
          <select className={`${input} mt-1`} value={apkStatus} onChange={(e) => setApkStatus(e.target.value)}>
            <option value="nao_solicitado">Não solicitado</option>
            <option value="solicitado">Solicitado</option>
            <option value="em_geracao">Em geração</option>
            <option value="pronto">Pronto (com link de download)</option>
          </select>
        </label>
        <label className="text-sm text-ink">
          Link de download do APK
          <input className={`${input} mt-1`} value={apkUrl} onChange={(e) => setApkUrl(e.target.value)} placeholder="https://…" inputMode="url" />
        </label>
        <label className="text-sm text-ink">
          Estado da Play Store
          <select className={`${input} mt-1`} value={playStatus} onChange={(e) => setPlayStatus(e.target.value)}>
            <option value="nao_solicitado">Não solicitada</option>
            <option value="aguardando_valor">Aguardando valor da taxa</option>
            <option value="aguardando_pagamento">Aguardando pagamento da taxa</option>
            <option value="solicitado">Solicitada (taxa paga)</option>
            <option value="em_publicacao">Em publicação</option>
            <option value="publicado">Publicado</option>
          </select>
        </label>
        <label className="text-sm text-ink">
          Link na Play Store
          <input className={`${input} mt-1`} value={playUrl} onChange={(e) => setPlayUrl(e.target.value)} placeholder="https://play.google.com/…" inputMode="url" />
        </label>
      </div>
      <div>
        <button type="button" disabled={isPending} onClick={salvar} className={btn}>
          Salvar pedido do aplicativo
        </button>
      </div>
      {message && <p role="status" className="text-xs text-ink-soft">{message}</p>}
    </li>
  );
}

function LinhaDominio({ pedido }: { pedido: PedidoDominio }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function acao(tipo: "ativar" | "aguardando_configuracao" | "recusar") {
    setMessage(null);
    startTransition(async () => {
      const r = await setDomainStatusAction({ storeId: pedido.storeId, projectId: pedido.projectId, acao: tipo });
      setMessage(r.success ? "Domínio atualizado." : r.error ?? "Não foi possível atualizar.");
      if (r.success) router.refresh();
    });
  }

  return (
    <li className="flex flex-col gap-2 rounded-2xl border border-line bg-paper p-4">
      <p className="text-sm font-semibold text-ink">
        {pedido.dominio}{" "}
        <span className="font-normal text-ink-soft">
          · {pedido.nome} · {DOMINIO_STATUS_LABEL[pedido.status] ?? pedido.status}
        </span>
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={isPending} onClick={() => acao("aguardando_configuracao")} className={btnGhost}>
          DNS recebido
        </button>
        <button type="button" disabled={isPending} onClick={() => acao("ativar")} className={btn}>
          Ativar domínio
        </button>
        <button type="button" disabled={isPending} onClick={() => acao("recusar")} className={btnGhost}>
          Recusar
        </button>
      </div>
      {message && <p role="status" className="text-xs text-ink-soft">{message}</p>}
    </li>
  );
}

/**
 * Fila da Etapa 5 no painel de briefings: aplicativos transformados com
 * pedidos de APK/Play Store para executar e domínios próprios para ativar.
 */
export default function PedidosAplicativos({
  apps,
  dominios,
}: {
  apps: PedidoApp[];
  dominios: PedidoDominio[];
}) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <h2 className="text-base font-semibold text-ink">Aplicativos, APK, Play Store e domínios</h2>
      <p className="mt-1 text-sm text-ink-soft">
        APK: gere a partir do manifest do app (ex.: PWABuilder ou Bubblewrap, com a chave de assinatura da
        Vecorion e o arquivo de verificação em /.well-known/assetlinks.json via variável de ambiente) e cole o
        link de download — o cliente baixa direto pelo navegador, sem Play Store. Play Store: publique
        manualmente na conta de desenvolvedor da Vecorion depois da taxa paga; a assinatura mensal do app
        continua e não há transferência. Domínio: adicione o domínio no Netlify (Domain management), confirme o
        DNS do cliente, aguarde o HTTPS e só então ative aqui.
      </p>

      <h3 className="mt-5 text-sm font-semibold text-ink">Aplicativos dos clientes ({apps.length})</h3>
      {apps.length === 0 ? (
        <p className="mt-2 text-sm text-ink-soft">Nenhum cliente transformou loja/site em aplicativo ainda.</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {apps.map((a) => (
            <LinhaApp key={a.id} pedido={a} />
          ))}
        </ul>
      )}

      <h3 className="mt-6 text-sm font-semibold text-ink">Domínios próprios solicitados ({dominios.length})</h3>
      {dominios.length === 0 ? (
        <p className="mt-2 text-sm text-ink-soft">Nenhum domínio próprio aguardando ativação.</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {dominios.map((d) => (
            <LinhaDominio key={`${d.storeId ?? d.projectId}-${d.dominio}`} pedido={d} />
          ))}
        </ul>
      )}
    </section>
  );
}
