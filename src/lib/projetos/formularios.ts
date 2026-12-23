import { z } from "zod";
import { normalizeWhatsapp } from "@/lib/briefing/schema";

export type ProjectKind = "loja" | "site" | "imagens" | "videos" | "redes-sociais" | "gestao-anuncios" | "robo" | "curso";
export const PROJECT_KINDS: ProjectKind[] = ["loja", "site", "imagens", "videos", "redes-sociais", "gestao-anuncios", "robo", "curso"];

export const PROJECT_LABEL: Record<ProjectKind, string> = {
  loja: "Loja virtual",
  site: "Site",
  imagens: "Imagens",
  videos: "Vídeos",
  "redes-sociais": "Redes sociais",
  "gestao-anuncios": "Gestão de anúncios",
  robo: "Robô Instagram + WhatsApp",
  curso: "Curso online",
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

  "redes-sociais": [
    { title: "Sobre a empresa e os perfis", fields: [
      text("empresa", "Nome da empresa", { required: true }),
      text("segmento", "Segmento", { required: true, placeholder: "Ex.: loja de roupas, clínica, jardinagem" }),
      area("descricao", "O que a empresa vende/oferece", { required: true }),
      text("instagram", "Instagram (@ ou link)", { required: true }),
      text("facebook", "Página do Facebook (link)"),
      text("youtube", "Canal do YouTube (link)"),
      text("google_maps", "Perfil no Google/Maps (link ou nome)"),
      text("publico", "Público-alvo"),
    ] },
    { title: "Conteúdo do mês", fields: [
      area("temas_mes", "Temas do primeiro mês", { required: true, help: "Produtos, serviços, promoções e assuntos que devem aparecer. Todo mês você envia um novo briefing de temas atualizando este." }),
      multi("objetivos", "Objetivos do conteúdo", ["Vender", "Receber pedidos no WhatsApp", "Ganhar seguidores", "Mostrar bastidores/trabalho", "Divulgar promoções", "Fortalecer a marca"], { required: true }),
      pick("estilo", "Estilo do conteúdo", ESTILOS),
      text("cores", "Cores e identidade visual"),
      area("restricoes", "O que NÃO postar", { help: "Temas, palavras ou formatos que você não quer nas suas redes." }),
      area("referencias", "Referências", { help: "Perfis ou posts que você gosta. Imagens você anexa mais abaixo." }),
    ] },
    { title: "Autorização de publicação (sem senha)", fields: [
      pick("acesso_meta", "Meta Business Suite (Instagram/Facebook)", ["Já autorizei a Vecorion", "Vou autorizar com a orientação da Vecorion", "Ainda não tenho Business Suite"], { required: true, help: "A publicação é feita com acesso de gerente/editor autorizado por você. Nunca pedimos sua senha." }),
      pick("acesso_youtube", "YouTube Studio (Shorts)", ["Já autorizei a Vecorion como editor", "Vou autorizar com a orientação da Vecorion", "Não vou usar YouTube por enquanto"]),
      pick("acesso_google", "Google/Maps (perfil da empresa)", ["Já autorizei a Vecorion como gerente", "Vou autorizar com a orientação da Vecorion", "Não tenho perfil no Google ainda"]),
    ] },
    { title: "Contato", fields: [
      text("whatsapp", "WhatsApp (com DDD)", { required: true, placeholder: "(19) 99999-9999" }),
      text("email_contato", "E-mail de contato"),
      area("observacoes", "Observações adicionais"),
    ] },
  ],
  "gestao-anuncios": [
    { title: "Sobre a empresa e a oferta", fields: [
      text("empresa", "Nome da empresa", { required: true }),
      text("segmento", "Segmento", { required: true }),
      area("descricao", "O que você quer anunciar", { required: true, help: "Produto, serviço ou oferta principal das campanhas." }),
      text("publico", "Público-alvo"),
      text("regiao", "Região dos anúncios", { required: true, placeholder: "Ex.: Indaiatuba e região, todo o Brasil" }),
      text("link_destino", "Link de destino (loja, site ou WhatsApp)"),
    ] },
    { title: "Investimento e plataformas", fields: [
      text("investimento_mensal", "Investimento mensal em anúncios (R$)", { required: true, placeholder: "Ex.: 600", help: "Valor que você pretende investir em mídia por mês, pago por você na sua conta de anúncio. A gestão da Vecorion é 20% desse valor (90% OFF na taxa do 1º mês)." }),
      multi("plataformas", "Onde anunciar", ["Google", "Facebook", "Instagram"], { required: true }),
      area("temas_mes", "Temas e ofertas do primeiro mês", { required: true, help: "Promoções e assuntos do mês. Todo mês você atualiza este briefing com os temas novos." }),
      pick("ja_anuncia", "Você já anuncia hoje?", ["Sim, já tenho campanhas", "Já anunciei antes", "Nunca anunciei"], { required: true }),
    ] },
    { title: "Contas de anúncio (sem senha)", fields: [
      text("conta_google_ads", "Conta do Google Ads (ID ou nome)"),
      text("conta_meta_ads", "Conta de anúncios do Facebook/Instagram (ID ou nome)"),
      pick("acesso_gestor", "Acesso de gestor para a Vecorion", ["Já autorizei a Vecorion como gestor", "Vou autorizar com a orientação da Vecorion", "Ainda não tenho conta de anúncio"], { required: true, help: "A conta e o pagamento da mídia continuam seus. Nunca pedimos sua senha." }),
    ] },
    { title: "Contato", fields: [
      text("whatsapp", "WhatsApp (com DDD)", { required: true, placeholder: "(19) 99999-9999" }),
      text("email_contato", "E-mail de contato"),
      area("observacoes", "Observações adicionais"),
    ] },
  ],
  robo: [
    { title: "Perfis e número", fields: [
      text("empresa", "Nome da empresa", { required: true }),
      text("segmento", "Segmento", { required: true }),
      text("instagram", "Instagram (@ ou link)", { required: true, help: "Perfil onde os comentários em Reels/posts vão disparar o direct." }),
      text("whatsapp_numero", "Número do WhatsApp do robô (com DDD)", { required: true, placeholder: "(19) 99999-9999", help: "Número que vai responder automaticamente. A conexão é feita com autorização do dono, sem senha." }),
      pick("conexao", "Conexão das contas", ["Já autorizei a conexão", "Vou autorizar com a orientação da Vecorion", "Preciso de ajuda para conectar"], { required: true }),
    ] },
    { title: "Mensagens e ativação", fields: [
      area("mensagem_direct", "Mensagem do direct para quem comentar", { required: true, help: "Texto que a pessoa recebe no direct depois de comentar. Pode incluir link da loja/produto." }),
      text("palavras_ativacao", "Palavras de ativação no comentário", { placeholder: "Ex.: eu quero, link, preço — vazio = qualquer comentário" }),
      area("mensagem_whatsapp", "Resposta automática no WhatsApp", { required: true, help: "Mensagem de boas-vindas/resposta que o robô envia. Pode listar opções (ex.: 1 preços, 2 endereço)." }),
      area("palavras_whatsapp", "Palavras-chave no WhatsApp e respostas", { help: "Ex.: \u201cpreço\u201d → tabela de preços; \u201chorário\u201d → horário de funcionamento." }),
      text("intervalo_minutos", "Intervalo mínimo por pessoa (minutos)", { placeholder: "Ex.: 60", help: "Proteção anti-spam: a mesma pessoa não recebe direct de novo antes desse intervalo. Vazio = padrão definido na configuração." }),
    ] },
    { title: "Contato", fields: [
      text("whatsapp", "Seu WhatsApp de contato (com DDD)", { required: true, placeholder: "(19) 99999-9999" }),
      text("email_contato", "E-mail de contato"),
      area("observacoes", "Observações adicionais"),
    ] },
  ],
  curso: [
    { title: "Sobre o curso", fields: [
      text("empresa", "Nome do curso ou da sua marca", { required: true }),
      text("segmento", "Tema do curso", { required: true, placeholder: "Ex.: jardinagem para iniciantes, vendas no WhatsApp" }),
      area("descricao", "O que o aluno aprende", { required: true }),
      text("publico", "Para quem é o curso"),
      pick("nivel", "Nível", ["Iniciante", "Intermediário", "Avançado", "Todos os níveis"]),
    ] },
    { title: "Aulas e módulos", fields: [
      area("modulos", "Módulos do curso", { required: true, help: "Liste os módulos e, se já souber, as aulas de cada um." }),
      pick("material", "Material das aulas", ["Já tenho os vídeos gravados", "Vou gravar com orientação da Vecorion", "Preciso produzir o material com a Vecorion"], { required: true }),
      multi("extras", "Além das aulas, o curso terá", ["Material em PDF", "Certificado", "Grupo de alunos", "Aulas ao vivo", "Exercícios"], {}),
      text("preco_curso", "Preço de venda pretendido do curso (R$)", { placeholder: "Ex.: 97,00 — pode definir depois" }),
    ] },
    { title: "Venda e visual", fields: [
      pick("venda", "Como o curso será vendido", ["Pela minha loja no sistema Vecorion", "Ainda não tenho loja — quero criar", "Página de venda do curso"], { required: true }),
      text("cores", "Cores e identidade visual"),
      pick("estilo", "Estilo desejado", ESTILOS),
      area("referencias", "Referências", { help: "Cursos ou páginas que você gosta. Imagens você anexa mais abaixo." }),
    ] },
    { title: "Contato", fields: [
      text("whatsapp", "WhatsApp (com DDD)", { required: true, placeholder: "(19) 99999-9999" }),
      text("email_contato", "E-mail de contato"),
      area("observacoes", "Observações adicionais"),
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
    if (kind === "gestao-anuncios") {
      const raw = String((data as Record<string, unknown>).investimento_mensal ?? "");
      const valor = Number(raw.replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3})/g, "").replace(",", "."));
      if (!Number.isFinite(valor) || valor <= 0) {
        ctx.addIssue({ code: "custom", path: ["investimento_mensal"], message: "Informe o investimento mensal em anúncios A gestão é 20% desse valor." });
      }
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
