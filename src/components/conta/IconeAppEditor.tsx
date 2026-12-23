"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ImageUp } from "lucide-react";
import { assinaturaUploadIconeAppAction, atualizarIconeAppAction } from "@/actions/conta/aplicativos";

/**
 * Ícone do aplicativo configurável pelo cliente: envia/troca a imagem
 * (upload direto ao Cloudinary, como logo/banner), com prévia. O manifest
 * do app e da loja passa a usar esse ícone. Ideal: imagem quadrada.
 */
export default function IconeAppEditor({
  appId,
  nome,
  iconUrl,
  dark = false,
}: {
  appId: string;
  nome: string;
  iconUrl: string | null;
  dark?: boolean;
}) {
  const router = useRouter();
  const [preview, setPreview] = useState<string | null>(iconUrl);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setMessage(null);
    if (!file.type.startsWith("image/")) return setError("Envie uma imagem (PNG, JPG ou WebP).");
    if (file.size > 5 * 1024 * 1024) return setError("Imagem muito grande. Envie uma de até 5 MB.");
    const localPreview = URL.createObjectURL(file);
    setPreview(localPreview);
    startTransition(async () => {
      try {
        const sig = await assinaturaUploadIconeAppAction(appId);
        if (!sig.success) throw new Error(sig.error);
        const formData = new FormData();
        formData.append("file", file);
        formData.append("api_key", sig.data.apiKey);
        formData.append("timestamp", String(sig.data.timestamp));
        formData.append("signature", sig.data.signature);
        formData.append("folder", sig.data.folder);
        const response = await fetch(`https://api.cloudinary.com/v1_1/${sig.data.cloudName}/image/upload`, {
          method: "POST",
          body: formData,
        });
        if (!response.ok) throw new Error("Falha no envio da imagem. Tente novamente.");
        const data = (await response.json()) as { secure_url: string };
        const saved = await atualizarIconeAppAction(appId, data.secure_url);
        if (!saved.success) throw new Error(saved.error);
        setPreview(saved.data.iconUrl);
        setMessage("Ícone do aplicativo atualizado. Quem instalar de novo já vê o novo ícone.");
        router.refresh();
      } catch (err) {
        setPreview(iconUrl);
        setError((err as Error).message || "Não foi possível enviar o ícone. Tente novamente.");
      } finally {
        URL.revokeObjectURL(localPreview);
      }
    });
  }

  return (
    <div className={dark ? "rounded-2xl bg-white/5 p-4" : "rounded-2xl border border-line bg-paper p-4"}>
      <p className={`flex items-center gap-2 text-sm font-semibold ${dark ? "text-white" : "text-ink"}`}>
        <ImageUp size={15} aria-hidden="true" /> Ícone do aplicativo
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt={`Ícone atual do aplicativo ${nome}`} className="h-16 w-16 rounded-2xl object-cover" />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-navy text-sm font-bold text-white">
            {nome.slice(0, 2).toUpperCase()}
          </div>
        )}
        <div>
          <label className={`text-sm ${dark ? "text-white/80" : "text-ink-soft"}`}>
            {preview ? "Trocar o ícone" : "Escolher o ícone"} (imagem quadrada, até 5 MB)
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={isPending}
              onChange={(e) => handleFile(e.target.files?.[0])}
              className="mt-2 block w-full text-sm"
            />
          </label>
          {isPending && <p className={`mt-1 text-xs ${dark ? "text-white/70" : "text-ink-soft"}`}>Enviando e salvando...</p>}
        </div>
      </div>
      {message && <p role="status" className="mt-2 text-sm font-semibold text-ciano">{message}</p>}
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-status-danger">{error}</p>}
    </div>
  );
}
