"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addDeliveryMediaAction, removeBriefFileAction, saveBriefSiteAction, setBriefReleasedAction, uploadSiteFilesAction, uploadSiteZipAction, uploadSiteZipFromUrlAction } from "@/actions/plataforma/entrega";
import { uploadFileToCloudinary, uploadFileToCloudinaryWithProgress } from "@/lib/cloudinary-client";
import { MAX_ENTREGA_MIDIAS, mediaTypeOf } from "@/lib/briefing/arquivos";

export type DeliveryFile = { id: string; url: string; media_type: string; name: string | null };

const input = "w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-navy";

export default function BriefDeliveryPanel({
  briefId, kind, siteSlug, hasSiteFile, released, entregas,
}: {
  briefId: string; kind: string; siteSlug: string | null; hasSiteFile: boolean; released: boolean; entregas: DeliveryFile[];
}) {
  const router = useRouter();
  const [slug, setSlug] = useState(siteSlug ?? "");
  useEffect(() => {
    if (!siteSlug) {
      const salvo = sessionStorage.getItem(`site-slug-${briefId}`);
      if (salvo) setSlug(salvo);
    }
  }, [briefId, siteSlug]);
  useEffect(() => {
    if (slug) sessionStorage.setItem(`site-slug-${briefId}`, slug);
  }, [briefId, slug]);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [uploadStage, setUploadStage] = useState<string | null>(null);
  const [html, setHtml] = useState<{ name: string; text: string } | null>(null);
  const [media, setMedia] = useState<File[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const left = MAX_ENTREGA_MIDIAS - entregas.length;

  function run(task: () => Promise<{ success: boolean; error?: string }>, ok: string) {
    setMessage(null);
    startTransition(async () => {
      try {
        const r = await task();
        if (r.success) {
          setMessage(ok);
          router.refresh();
        } else {
          setMessage(r.error ?? "Não foi possível concluir.");
        }
      } catch (err) {
        const msg = (err as Error).message || "";
        setMessage(/unexpected response/i.test(msg) ? "O envio foi cortado no caminho (arquivo grande). Tente de novo: agora o ZIP vai direto e não corta." : msg || "Não foi possível concluir.");
      }
    });
  }

  const [siteFiles, setSiteFiles] = useState<File[]>([]);
  const [siteZip, setSiteZip] = useState<File | null>(null);

  async function uploadZip() {
    if (!siteZip) return { success: false, error: "Selecione o ZIP do site." };
    if (siteZip.size > 12_000_000) return { success: false, error: "O ZIP passou de 12 MB. Reduza as imagens/vídeos e tente de novo." };
    try {
      // ZIP pequeno vai direto na ação; grande sobe pro Cloudinary primeiro,
      // porque a Function do Netlify corta requisição acima de ~6 MB.
      if (siteZip.size <= 3_500_000) {
        setUploadStage("Enviando o ZIP...");
        const buf = new Uint8Array(await siteZip.arrayBuffer());
        let bin = "";
        const CHUNK = 0x8000;
        for (let i = 0; i < buf.length; i += CHUNK) {
          bin += String.fromCharCode(...buf.subarray(i, i + CHUNK));
        }
        setUploadStage("Descompactando e salvando o site...");
        return await uploadSiteZipAction(briefId, slug, btoa(bin));
      }
      setUploadStage("Enviando o ZIP...");
      setUploadPct(0);
      const { url } = await uploadFileToCloudinaryWithProgress(siteZip, `vecorion/sites-zip/${briefId}`, setUploadPct);
      setUploadPct(null);
      setUploadStage("Descompactando e salvando o site...");
      return await uploadSiteZipFromUrlAction(briefId, slug, url);
    } finally {
      setUploadPct(null);
      setUploadStage(null);
    }
  }

  async function uploadSite() {
    const files: { path: string; content: string }[] = [];
    for (const file of siteFiles) {
      const path = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
      const binario = /\.(png|jpe?g|gif|webp|ico|woff2?|mp4|webm)$/i.test(path);
      if (binario) {
        const buf = new Uint8Array(await file.arrayBuffer());
        let bin = "";
        buf.forEach((b) => { bin += String.fromCharCode(b); });
        files.push({ path, content: btoa(bin) });
      } else {
        files.push({ path, content: await file.text() });
      }
    }
    return uploadSiteFilesAction(briefId, slug, files);
  }

  async function pickHtml(file: File | undefined) {
    if (!file) return setHtml(null);
    setHtml({ name: file.name, text: await file.text() });
  }

  function uploadMedia() {
    run(async () => {
      const uploaded: { url: string; mediaType: "imagem" | "video"; name: string }[] = [];
      for (const file of media.slice(0, Math.max(left, 0))) {
        const type = mediaTypeOf(file.type);
        if (type === "arquivo") throw new Error("Use só imagens ou vídeos.");
        const url = await uploadFileToCloudinary(file, type === "imagem" ? "image" : "video", `vecorion/entregas/${briefId}`);
        uploaded.push({ url, mediaType: type, name: file.name });
      }
      const r = await addDeliveryMediaAction(briefId, uploaded);
      if (r.success) setMedia([]);
      return r;
    }, "Mídias enviadas.");
  }

  return (
    <div className="flex flex-col gap-6">
      {kind === "site" && (
        <section className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="text-base font-semibold text-ink">1. Arquivo do site</h2>
          <p className="mt-1 text-sm text-ink-soft">{hasSiteFile ? "Já há um arquivo salvo. Enviar outro substitui o atual." : "Envie o arquivo HTML do site e escolha o endereço."}</p>
          <div className="mt-3 flex flex-col gap-3">
            <div className="flex items-center gap-2"><span className="text-sm text-ink-soft">/sites/</span><input className={input} value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} placeholder="nome-do-cliente" /></div>
            <input type="file" accept=".html,text/html" className="text-sm" onChange={(e) => pickHtml(e.target.files?.[0])} />
            <button type="button" disabled={isPending || !html || !slug} onClick={() => run(() => saveBriefSiteAction(briefId, slug, html!.text), "Site salvo.")} className="self-start rounded-full bg-navy px-5 py-2 text-sm font-semibold text-white disabled:opacity-40">Salvar site (HTML único)</button>
            <p className="mt-2 text-sm text-ink-soft">Ou suba o site completo em ZIP: o sistema descompacta sozinho (index.html, CSS, JS, imagens e vídeos dentro do ZIP).</p>
            <input type="file" accept=".zip,application/zip" className="text-sm" onChange={(e) => setSiteZip(e.target.files?.[0] ?? null)} />
            {siteZip && <p className="text-xs text-ink-soft">ZIP selecionado: {siteZip.name}</p>}
            <button type="button" disabled={isPending || !siteZip || !slug} onClick={() => run(uploadZip, "ZIP descompactado e site publicado dentro da Vecorion.")} className="min-h-12 self-start rounded-full bg-navy px-5 py-2 text-sm font-semibold text-white disabled:opacity-40">{isPending ? "Subindo..." : "Subir ZIP do site"}</button>
            {uploadStage && (
              <div role="status" aria-live="polite" className="flex flex-col gap-1">
                <p className="flex items-center gap-2 text-sm font-semibold text-ink"><span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-line border-t-navy" />{uploadStage}{uploadPct !== null ? ` ${uploadPct}%` : ""}</p>
                <div className="h-2 w-full overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-navy transition-all" style={{ width: `${uploadPct ?? 100}%` }} /></div>
                <p className="text-xs text-ink-soft">Não feche esta tela até aparecer a confirmação.</p>
              </div>
            )}
            <p className="mt-2 text-sm text-ink-soft">Ou selecione os arquivos soltos — index.html, CSS, JS e imagens. Atualizar depois é subir os arquivos novos aqui.</p>
            <input type="file" multiple accept=".html,.htm,.css,.js,.mjs,.json,.txt,.svg,.png,.jpg,.jpeg,.gif,.webp,.ico,.woff,.woff2,.mp4,.webm" className="text-sm" onChange={(e) => setSiteFiles(Array.from(e.target.files ?? []))} />
            {siteFiles.length > 0 && <p className="text-xs text-ink-soft">{siteFiles.length} arquivo(s): {siteFiles.map((f) => f.name).join(", ")}</p>}
            <button type="button" disabled={isPending || siteFiles.length === 0 || !slug} onClick={() => run(uploadSite, "Site publicado dentro da Vecorion.")} className="min-h-12 self-start rounded-full bg-navy px-5 py-2 text-sm font-semibold text-white disabled:opacity-40">{isPending ? "Subindo..." : "Subir arquivos do site"}</button>
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-base font-semibold text-ink">{kind === "site" ? "2." : "1."} Mídias da entrega ({entregas.length}/{MAX_ENTREGA_MIDIAS})</h2>
        {entregas.length > 0 && (
          <ul className="mt-3 flex flex-col gap-2 text-sm">
            {entregas.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-3">
                <a href={f.url} target="_blank" rel="noopener noreferrer" className="truncate text-navy underline">{f.name ?? f.url}</a>
                <button type="button" disabled={isPending} onClick={() => run(() => removeBriefFileAction(briefId, f.id), "Mídia removida.")} className="text-xs font-semibold text-status-danger hover:underline">Remover</button>
              </li>
            ))}
          </ul>
        )}
        {left > 0 ? (
          <div className="mt-3 flex flex-col gap-3">
            <input type="file" multiple accept="image/*,video/*" className="text-sm" onChange={(e) => setMedia(Array.from(e.target.files ?? []).slice(0, left))} />
            <button type="button" disabled={isPending || media.length === 0} onClick={uploadMedia} className="self-start rounded-full bg-navy px-5 py-2 text-sm font-semibold text-white disabled:opacity-40">{isPending ? "Enviando..." : "Enviar mídias"}</button>
          </div>
        ) : (
          <p className="mt-3 text-sm text-ink-soft">Limite de {MAX_ENTREGA_MIDIAS} mídias atingido. Remova uma para enviar outra.</p>
        )}
      </section>

      <section className="rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-base font-semibold text-ink">{kind === "site" ? "3." : "2."} Liberar para o cliente</h2>
        <p className="mt-1 text-sm text-ink-soft">{released ? "Entrega liberada: o cliente já vê e pode compartilhar." : "Enquanto não liberar, o cliente não vê a entrega nem o link do site."}</p>
        <button type="button" disabled={isPending} onClick={() => run(() => setBriefReleasedAction(briefId, !released), released ? "Entrega recolhida." : "Entrega liberada.")} className={`mt-3 rounded-full px-5 py-2 text-sm font-semibold text-white disabled:opacity-40 ${released ? "bg-status-danger" : "bg-status-success"}`}>
          {released ? "Recolher entrega" : "Liberar entrega"}
        </button>
      </section>
      {message && <p role="status" className="text-sm text-ink-soft">{message}</p>}
    </div>
  );
}
