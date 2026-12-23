"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createProjectAction, updateBriefingAction } from "@/actions/projetos";
import { getReferenceUploadSignatureAction } from "@/actions/conta/briefing-arquivos";
import { mediaTypeOf } from "@/lib/briefing/arquivos";
import { FORMULARIOS, type BriefingData, type FieldDef, type ProjectKind } from "@/lib/projetos/formularios";

const input = "mt-2 w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-navy";

type Tag = "logotipo" | "referencia" | "material";
type Uploaded = { url: string; mediaType: "imagem" | "video" | "arquivo"; name: string; tag: Tag };

const FILE_GROUPS: Record<ProjectKind, { tag: Tag; label: string; help: string }[]> = {
  loja: [
    { tag: "logotipo", label: "Logotipo", help: "Imagem da sua marca." },
    { tag: "referencia", label: "Imagens de referência", help: "Lojas, vitrines ou fotos que você gosta." },
    { tag: "material", label: "Fotos dos produtos", help: "Fotos e materiais dos produtos que vão entrar na loja." },
  ],
  site: [
    { tag: "logotipo", label: "Logotipo", help: "Imagem da sua marca." },
    { tag: "referencia", label: "Imagens de referência", help: "Sites, layouts ou fotos que você gosta." },
    { tag: "material", label: "Textos e materiais", help: "Fotos, documentos e textos que devem entrar no site." },
  ],
  imagens: [
    { tag: "logotipo", label: "Logotipo e materiais da marca", help: "Logo, manual de marca, fontes." },
    { tag: "referencia", label: "Imagens de referência", help: "Exemplos do estilo que você quer." },
  ],
  videos: [
    { tag: "logotipo", label: "Logotipo", help: "Imagem da sua marca." },
    { tag: "referencia", label: "Imagens e vídeos de referência", help: "Exemplos do estilo que você quer." },
    { tag: "material", label: "Materiais para o vídeo", help: "Fotos e vídeos que devem aparecer." },
  ],
  "redes-sociais": [
    { tag: "logotipo", label: "Logotipo e identidade", help: "Logo, cores e materiais da marca." },
    { tag: "referencia", label: "Referências de conteúdo", help: "Posts e perfis que você gosta." },
    { tag: "material", label: "Fotos e vídeos da empresa", help: "Material real para usar nos posts e Reels." },
  ],
  "gestao-anuncios": [
    { tag: "logotipo", label: "Logotipo e identidade", help: "Logo e materiais da marca." },
    { tag: "referencia", label: "Referências de anúncios", help: "Anúncios que você gosta ou já rodou." },
    { tag: "material", label: "Fotos dos produtos/serviços", help: "Material para os criativos dos anúncios." },
  ],
  robo: [
    { tag: "referencia", label: "Exemplos de mensagens", help: "Prints ou textos de atendimento que você já usa." },
  ],
  curso: [
    { tag: "logotipo", label: "Capa e identidade do curso", help: "Logo, capa ou materiais da marca." },
    { tag: "material", label: "Material das aulas", help: "Roteiros, PDFs e materiais que já tiver." },
  ],
};

function Field({ f, value, onChange }: { f: FieldDef; value: string | string[]; onChange: (v: string | string[]) => void }) {
  const id = `f-${f.name}`;
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-ink">{f.label}{f.required && <span className="ml-1 text-status-danger" aria-hidden="true">*</span>}</label>
      {f.type === "text" && <input id={id} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} className={input} placeholder={f.placeholder} maxLength={f.max} />}
      {f.type === "textarea" && <textarea id={id} rows={3} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} className={input} maxLength={f.max} />}
      {f.type === "select" && (
        <select id={id} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} className={input}>
          <option value="">Escolha...</option>
          {f.options?.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      )}
      {f.type === "multiselect" && (
        <div id={id} className="mt-2 flex flex-wrap gap-2">
          {f.options?.map((o) => {
            const list = Array.isArray(value) ? value : [];
            const on = list.includes(o);
            return (
              <button key={o} type="button" aria-pressed={on} onClick={() => onChange(on ? list.filter((x) => x !== o) : [...list, o])}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium ${on ? "border-navy bg-navy text-white" : "border-line text-ink hover:bg-paper"}`}>{o}</button>
            );
          })}
        </div>
      )}
      {f.help && <p className="mt-1 text-xs text-ink-soft">{f.help}</p>}
    </div>
  );
}

/**
 * Briefing especializado de um serviço. Em modo "edit", salvar cria uma nova versão.
 * Em modo "create", o preenchimento fica salvo neste aparelho (rascunho):
 * quem ainda não tem conta preenche, entra/cadastra e volta sem perder nada.
 */
export default function ProjectBriefForm({ kind, mode, projectId, initial, isAuthenticated = true }: { kind: ProjectKind; mode: "create" | "edit"; projectId?: string; initial?: BriefingData; isAuthenticated?: boolean }) {
  const router = useRouter();
  const [values, setValues] = useState<BriefingData>(initial ?? {});
  const [files, setFiles] = useState<Record<Tag, File[]>>({ logotipo: [], referencia: [], material: [] });
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const draftKey = `vecorion-briefing-${kind}`;

  useEffect(() => {
    if (mode !== "create") return;
    try {
      const saved = window.localStorage.getItem(draftKey);
      if (saved) setValues((prev) => ({ ...(JSON.parse(saved) as BriefingData), ...prev }));
    } catch { /* rascunho ilegível: começa do zero */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function setField(name: string, v: string | string[]) {
    setValues((prev) => {
      const next = { ...prev, [name]: v };
      if (mode === "create") {
        try { window.localStorage.setItem(draftKey, JSON.stringify(next)); } catch { /* sem espaço: segue sem rascunho */ }
      }
      return next;
    });
  }

  async function uploadAll(): Promise<Uploaded[]> {
    const out: Uploaded[] = [];
    for (const group of FILE_GROUPS[kind]) {
      for (const file of files[group.tag]) {
        const sig = await getReferenceUploadSignatureAction();
        const form = new FormData();
        form.append("file", file);
        form.append("api_key", sig.apiKey);
        form.append("timestamp", String(sig.timestamp));
        form.append("signature", sig.signature);
        form.append("folder", sig.folder);
        const res = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/auto/upload`, { method: "POST", body: form });
        if (!res.ok) throw new Error(`Falha no envio de "${file.name}".`);
        const data = (await res.json()) as { secure_url: string };
        out.push({ url: data.secure_url, mediaType: mediaTypeOf(file.type), name: file.name, tag: group.tag });
      }
    }
    return out;
  }

  function submit() {
    setError(null);
    if (mode === "create" && !isAuthenticated) {
      // Rascunho já salvo neste aparelho: entra/cadastra e volta para este
      // briefing com tudo preenchido, só conferir e enviar.
      try { window.localStorage.setItem(draftKey, JSON.stringify(values)); } catch { /* segue mesmo assim */ }
      router.push(`/cadastro?redirecionar=${encodeURIComponent(`/pedido/${kind}`)}`);
      return;
    }
    startTransition(async () => {
      try {
        const uploaded = await uploadAll();
        if (mode === "create") {
          const r = await createProjectAction({ kind, data: values, files: uploaded });
          if (!r.success) return setError(r.error);
          try { window.localStorage.removeItem(draftKey); } catch { /* ok */ }
          // Próximo passo do fluxo: pagamento (1º mês 90% OFF ou pacote).
          router.push(`/conta/projetos/${r.data.projectId}/pagamento?novo=1`);
        } else {
          const r = await updateBriefingAction(projectId!, values, uploaded);
          if (!r.success) return setError(r.error);
          router.push(`/conta/projetos/${projectId}?versao=${r.data.version}`);
        }
        router.refresh();
      } catch (err) {
        setError((err as Error).message || "Não foi possível enviar agora.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-8">
      {FORMULARIOS[kind].map((section) => (
        <fieldset key={section.title} className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
          <legend className="px-2 text-sm font-semibold text-navy">{section.title}</legend>
          {section.fields.map((f) => <Field key={f.name} f={f} value={values[f.name] ?? (f.type === "multiselect" ? [] : "")} onChange={(v) => setField(f.name, v)} />)}
        </fieldset>
      ))}

      <fieldset className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5">
        <legend className="px-2 text-sm font-semibold text-navy">Arquivos</legend>
        {FILE_GROUPS[kind].map((g) => (
          <div key={g.tag}>
            <label className="text-sm font-medium text-ink">{g.label}</label>
            <input type="file" multiple accept="image/*,video/*,.pdf,.doc,.docx" className="mt-2 block w-full text-sm"
              onChange={(e) => setFiles((prev) => ({ ...prev, [g.tag]: Array.from(e.target.files ?? []) }))} />
            <p className="mt-1 text-xs text-ink-soft">{g.help}</p>
          </div>
        ))}
        <p className="text-xs text-ink-soft">Até 10 arquivos por envio.</p>
      </fieldset>

      {error && <p role="alert" className="text-sm text-status-danger">{error}</p>}
      {mode === "create" && !isAuthenticated && (
        <p className="rounded-xl bg-paper p-4 text-sm text-ink-soft">
          Preencha tranquilo: fica salvo neste aparelho. Para enviar, você cria sua conta (ou entra) e volta
          automaticamente para este briefing, sem perder nada.
        </p>
      )}
      <button type="button" onClick={submit} disabled={isPending} className="self-start rounded-full bg-navy px-8 py-3 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">
        {isPending ? "Enviando..." : mode === "create" ? (isAuthenticated ? "Enviar briefing e continuar" : "Criar conta e enviar o briefing") : "Salvar nova versão do briefing"}
      </button>
    </div>
  );
}
