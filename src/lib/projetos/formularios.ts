import { z } from "zod";
import { normalizeWhatsapp } from "@/lib/briefing/schema";

export type ProjectKind = "loja" | "site" | "imagens" | "videos";
export const PROJECT_KINDS: ProjectKind[] = ["loja", "site", "imagens", "videos"];

export const PROJECT_LABEL: Record<ProjectKind, string> = {
  loja: "Loja virtual",
  site: "Site",
  imagens: "Imagens",
  videos: "Vídeos",
};

export type FieldType = "text" | "textarea" | "select" | "multiselect";
export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: string[];
  help?: string;
  placeholder?: string;
  max?: number;
}
export interface Section { title: string; fields: FieldDef[] }

const text = (name: string, label: string, extra: Partial<FieldDef> = {}): FieldDef => ({ name, label, type: "text", max: 160, ...extra });
const area = (name: string, label: string, extra: Partial<FieldDef> = {}): FieldDef => ({ name, label, type: "textarea", max: 1500, ...extra });
const pick = (name: string, label: string, options: string[], extra: Partial<FieldDef> = {}): FieldDef => ({ name, label, type: "select", options, ...extra });
const multi = (name: string, label: string, options: string[], extra: Partial<FieldDef> = {}): FieldDef => ({ name, label, type: "multiselect", options, ...extra });

const ESTILOS = ["Moderno", "Minimalista", "Elegante e premium", "Colorido e ousado", "Clássico", "Divertido", "Outro"];

export const FORMULARIOS: Record<ProjectKind, Section[]> = {
  loja: [
    { title: "Sobre a loja", fields: [
      text("empresa", "Nome da loja", { required: true }),
      text("segmento", "O que você vende", { required: true, placeholder: "Ex.: roupas, eletrônicos, doces, e-books" }),
      area("descricao", "Descrição da loja", { required: true, help: "O que a loja vende e para quem. Esse texto ajuda a montar a vitrine." }),
      pick("tipo_produto", "Tipo de produto", ["Produtos físicos", "Produtos digitais", "Físicos e digitais", "Restaurante / delivery"], { required: true }),
      text("publico", "Público-alvo"),
    ] },
    { title: "Produtos e venda", fields: [
      area("produtos", "Produtos que vão entrar primeiro", { required: true, help: "Liste os principais produtos, com preço se já souber." }),
      multi("categorias", "Categorias da loja", ["Eletrônicos", "Roupas e acessórios", "Beleza", "Casa", "Alimentos", "E-books e cursos", "Serviços", "Outras"]),
      pick("entrega", "Como o cliente recebe", ["Envio pelos Correios/transportadora", "Entrega local", "Retirada no local", "Entrega digital (download)", "Ainda não sei"]),
      pick("estoque", "Você já tem os produtos?", ["Sim, tenho estoque", "Vou comprar conforme vender", "São produtos digitais", "Ainda estou decidindo"]),
    ] },
    { title: "Visual", fields: [
      text("cores", "Cores e identidade visual", { placeholder: "Ex.: preto e ciano, conforme a logomarca" }),
      pick("estilo", "Estilo desejado", ESTILOS),
      area("referencias", "Referências visuais", { help: "Links de lojas que você gosta. Imagens de referência você anexa mais abaixo." }),
    ] },
    { title: "Contato", fields: [
      text("whatsapp", "WhatsApp (com DDD)", { required: true, placeholder: "(19) 99999-9999" }),
      text("email_contato", "E-mail de contato"),
      text("endereco", "Endereço (se tiver loja física)"),
      text("redes_sociais", "Redes sociais", { placeholder: "Links ou @ do Instagram, Facebook etc." }),
      text("dominio", "Domínio próprio, se já tiver", { placeholder: "Ex.: minhaloja.com.br" }),
    ] },
    { title: "Observações", fields: [area("observacoes", "Observações adicionais")] },
  ],
  site: [
    { title: "Sobre a empresa", fields: [
      text("empresa", "Nome da empresa", { required: true }),
      text("segmento", "Segmento de atuação", { required: true, placeholder: "Ex.: advocacia, restaurante, clínica" }),
      area("descricao", "Descrição da empresa", { required: true }),
      area("objetivo", "Objetivo do site", { required: true, help: "Ex.: apresentar a empresa, gerar contatos, vender serviços." }),
      text("publico", "Público-alvo"),
    ] },
    { title: "Visual", fields: [
      text("cores", "Cores e identidade visual", { placeholder: "Ex.: azul e dourado, conforme a logomarca" }),
      pick("estilo", "Estilo desejado", ESTILOS),
      area("referencias", "Referências visuais", { help: "Links de sites que você gosta. Imagens de referência você anexa mais abaixo." }),
    ] },
    { title: "Conteúdo", fields: [
      multi("paginas", "Páginas necessárias", ["Início", "Sobre a empresa", "Serviços", "Produtos", "Galeria", "Depoimentos", "Perguntas frequentes", "Blog", "Contato"], { required: true }),
      area("conteudo_inicio", "O que deve aparecer na página inicial"),
      area("conteudo_sobre", "Texto sobre a empresa"),
      area("servicos", "Serviços oferecidos"),
      area("produtos", "Produtos (se houver)"),
      pick("textos", "Textos e materiais", ["Vou enviar os textos prontos", "Preciso que vocês criem os textos"]),
    ] },
    { title: "Contato", fields: [
      text("whatsapp", "WhatsApp (com DDD)", { required: true, placeholder: "(19) 99999-9999" }),
      text("email_contato", "E-mail de contato"),
      text("endereco", "Endereço"),
      text("redes_sociais", "Redes sociais", { placeholder: "Links ou @ do Instagram, Facebook etc." }),
      pick("formulario_contato", "Formulário de contato no site", ["Sim", "Não"]),
      text("dominio", "Domínio próprio, se já tiver", { placeholder: "Ex.: minhaempresa.com.br" }),
    ] },
    { title: "Observações", fields: [area("observacoes", "Observações adicionais")] },
  ],
  imagens: [
    { title: "Sobre o pedido", fields: [
      text("empresa", "Nome da empresa", { required: true }),
      text("segmento", "Segmento", { required: true }),
      area("objetivo", "Objetivo das imagens", { required: true }),
      multi("onde_usar", "Onde serão utilizadas", ["Instagram", "Facebook", "WhatsApp", "Site", "Anúncios", "Impresso", "Outro"], { required: true }),
      text("quantidade", "Quantas imagens você precisa?", { required: true, placeholder: "Ex.: 10 posts + 5 stories", help: "A quantidade define o valor do pacote fechado." }),
      text("publico", "Público-alvo"),
    ] },
    { title: "Visual", fields: [
      pick("estilo", "Estilo visual", ESTILOS),
      text("cores", "Cores"),
      area("identidade", "Identidade da marca", { help: "Fontes, tom de voz, o que a marca transmite." }),
      area("produtos", "Produtos ou serviços a mostrar"),
      area("referencias", "Referências visuais", { help: "Links de exemplos. Imagens você anexa mais abaixo." }),
    ] },
    { title: "Formato e conteúdo", fields: [
      multi("formatos", "Formatos desejados", ["Quadrado 1:1", "Retrato 4:5", "Story 9:16", "Paisagem 16:9", "Banner"], { required: true }),
      text("dimensoes", "Dimensões específicas", { placeholder: "Ex.: 1080 x 1350 px" }),
      area("textos", "Textos que devem aparecer nas imagens"),
      area("composicao", "Preferências de composição"),
      area("restricoes", "Restrições", { help: "O que NÃO fazer: cores, estilos, elementos." }),
    ] },
    { title: "Contato", fields: [
      text("whatsapp", "WhatsApp (com DDD)", { required: true, placeholder: "(19) 99999-9999" }),
      area("observacoes", "Observações"),
    ] },
  ],
  videos: [
    { title: "Sobre o pedido", fields: [
      text("empresa", "Nome da empresa", { required: true }),
      text("segmento", "Segmento", { required: true }),
      area("objetivo", "Objetivo do vídeo", { required: true }),
      multi("plataformas", "Onde será publicado", ["Instagram", "TikTok", "YouTube", "Facebook", "WhatsApp", "Site", "Anúncios"], { required: true }),
      text("quantidade", "Quantos vídeos você precisa?", { required: true, placeholder: "Ex.: 3 vídeos", help: "A quantidade define o valor do pacote fechado." }),
      text("publico", "Público-alvo"),
    ] },
    { title: "Formato", fields: [
      pick("estilo", "Estilo", ["Cinematográfico", "Comercial", "Institucional", "Animado", "Depoimento", "Divertido"]),
      pick("duracao", "Duração desejada", ["Até 15 segundos", "30 segundos", "60 segundos", "Mais de 60 segundos"], { required: true }),
      pick("formato", "Formato do vídeo", ["16:9 (horizontal)", "9:16 (vertical)", "1:1 (quadrado)"], { required: true }),
    ] },
    { title: "Conteúdo", fields: [
      area("identidade", "Identidade visual e cores"),
      area("produtos", "Produtos e serviços"),
      area("mensagem", "Mensagem principal", { required: true }),
      pick("narracao", "Narração", ["Sem narração", "Voz masculina", "Voz feminina", "Vou enviar a minha"]),
      text("musica", "Preferência musical", { placeholder: "Ex.: animada, calma, sem música" }),
      area("textos", "Textos e chamadas na tela"),
      area("referencias", "Referências", { help: "Links de vídeos que você gosta. Imagens você anexa mais abaixo." }),
    ] },
    { title: "Contato", fields: [
      text("whatsapp", "WhatsApp (com DDD)", { required: true, placeholder: "(19) 99999-9999" }),
      area("observacoes", "Observações"),
    ] },
  ],
};

export function fieldsOf(kind: ProjectKind): FieldDef[] {
  return FORMULARIOS[kind].flatMap((s) => s.fields);
}

function fieldSchema(f: FieldDef): z.ZodTypeAny {
  if (f.type === "multiselect") {
    const base = z.array(z.enum(f.options as [string, ...string[]])).max(f.options?.length ?? 10);
    return f.required ? base.min(1, `Escolha ao menos uma opção em "${f.label}".`) : base.optional().default([]);
  }
  if (f.type === "select") {
    const base = z.enum(f.options as [string, ...string[]]);
    return f.required ? base : base.or(z.literal("")).optional().default("");
  }
  const base = z.string().trim().max(f.max ?? 160);
  return f.required ? base.min(2, `Preencha "${f.label}".`) : base.optional().default("");
}

/** Validação própria de cada serviço: só aceita os campos daquele briefing. */
export function briefingSchemaFor(kind: ProjectKind) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const f of fieldsOf(kind)) shape[f.name] = fieldSchema(f);
  return z.object(shape).superRefine((data, ctx) => {
    const digits = String((data as Record<string, unknown>).whatsapp ?? "");
    const normalized = normalizeWhatsapp(digits);
    if (normalized.length < 12 || normalized.length > 13) {
      ctx.addIssue({ code: "custom", path: ["whatsapp"], message: "Informe um WhatsApp com DDD." });
    }
  });
}

export type BriefingData = Record<string, string | string[]>;

/** Resumo do que mudou entre duas versões (usa os rótulos dos campos). */
export function summarizeChanges(kind: ProjectKind, prev: BriefingData, next: BriefingData): string {
  const changed = fieldsOf(kind)
    .filter((f) => JSON.stringify(prev[f.name] ?? (f.type === "multiselect" ? [] : "")) !== JSON.stringify(next[f.name] ?? (f.type === "multiselect" ? [] : "")))
    .map((f) => f.label);
  if (changed.length === 0) return "";
  const text = `Atualizado: ${changed.join(", ")}`;
  return text.length > 290 ? `${text.slice(0, 287)}...` : text;
}

/** Texto corrido do briefing, para o painel de entrega e para compatibilidade com os pedidos antigos. */
export function describeBriefing(kind: ProjectKind, data: BriefingData): string {
  const lines: string[] = [];
  for (const f of fieldsOf(kind)) {
    const v = data[f.name];
    const value = Array.isArray(v) ? v.join(", ") : v;
    if (value) lines.push(`${f.label}: ${value}`);
  }
  const full = lines.join("\n");
  return full.length > 2000 ? `${full.slice(0, 1997)}...` : full;
}
