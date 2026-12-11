"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createProjectAction, updateBriefingAction } from "@/actions/projetos";
import { getReferenceUploadSignatureAction } from "@/actions/conta/briefing-arquivos";
import { mediaTypeOf } from "@/lib/briefing/arquivos";
import { FORMULARIOS, type BriefingData, type FieldDef, type ProjectKind } from "@/lib/projetos/formularios";

const input = "mt-2 w-full rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-navy";

type Tag = "logotipo" | "referencia" | "material";
type Uploaded = { url: string; mediaType: "imagem" | "video" | "arquivo"; name: string; tag: Tag };

const FILE_GROUPS: Record<ProjectKind, { tag: Tag; label: string; help: string }[]> = {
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

/** Briefing especializado de um serviço. Em modo "edit", salvar cria uma nova versão do briefing. */
export default function ProjectBriefForm({ kind, mode, projectId, initial }: { kind: ProjectKind; mode: "create" | "edit"; projectId?: string; initial?: BriefingData }) {
  const router = useRouter();
  const [values, setValues] = useState<BriefingData>(initial ?? {});
  const [files, setFiles] = useState<Record<Tag, File[]>>({ logotipo: [], referencia: [], material: [] });
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function setField(name: string, v: string | string[]) {
    setValues((prev) => ({ ...prev, [name]: v }));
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
    startTransition(async () => {
      try {
        const uploaded = await uploadAll();
        if (mode === "create") {
          const r = await createProjectAction({ kind, data: values, files: uploaded });
          if (!r.success) return setError(r.error);
          router.push(`/conta/projetos/${r.data.projectId}?novo=1`);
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
      <button type="button" onClick={submit} disabled={isPending} className="self-start rounded-full bg-navy px-8 py-3 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">
        {isPending ? "Enviando..." : mode === "create" ? "Enviar pedido" : "Salvar nova versão do briefing"}
      </button>
    </div>
  );
}
