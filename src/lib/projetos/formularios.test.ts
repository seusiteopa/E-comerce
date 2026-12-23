import { describe, expect, it } from "vitest";
import { briefingSchemaFor, describeBriefing, fieldsOf, summarizeChanges, type BriefingData } from "./formularios";

const site = {
  empresa: "Padaria Boa", segmento: "Alimentação", descricao: "Padaria de bairro", objetivo: "Mostrar os produtos e receber pedidos",
  paginas: ["Início", "Contato"], whatsapp: "(19) 99189-2801",
};
const imagens = { empresa: "Studio X", segmento: "Beleza", objetivo: "Divulgar promoções", onde_usar: ["Instagram"], quantidade: "10 posts", formatos: ["Story 9:16"], whatsapp: "19991892801" };
const videos = { empresa: "Studio X", segmento: "Beleza", objetivo: "Vídeo institucional", plataformas: ["TikTok"], quantidade: "3 vídeos", duracao: "30 segundos", formato: "9:16 (vertical)", mensagem: "Beleza que cuida", whatsapp: "19991892801" };
const loja = { empresa: "Loja Boa", segmento: "Eletrônicos", descricao: "Eletrônicos para casa", tipo_produto: "Produtos físicos", produtos: "Luminária, fita LED", whatsapp: "19991892801" };

describe("briefings separados", () => {
  it("cada serviço aceita o próprio briefing", () => {
    expect(briefingSchemaFor("site").safeParse(site).success).toBe(true);
    expect(briefingSchemaFor("imagens").safeParse(imagens).success).toBe(true);
    expect(briefingSchemaFor("videos").safeParse(videos).success).toBe(true);
    expect(briefingSchemaFor("loja").safeParse(loja).success).toBe(true);
  });
  it("não mistura campos: site não tem formato de vídeo e vídeo não tem páginas", () => {
    const siteNames = fieldsOf("site").map((f) => f.name);
    const videoNames = fieldsOf("videos").map((f) => f.name);
    expect(siteNames).not.toContain("duracao");
    expect(siteNames).not.toContain("formatos");
    expect(videoNames).not.toContain("paginas");
    expect(fieldsOf("imagens").map((f) => f.name)).not.toContain("duracao");
  });
  it("o briefing de imagens não vale como briefing de vídeo", () => {
    expect(briefingSchemaFor("videos").safeParse(imagens).success).toBe(false);
    expect(briefingSchemaFor("site").safeParse(imagens).success).toBe(false);
  });
  it("recusa WhatsApp curto e campo obrigatório vazio", () => {
    expect(briefingSchemaFor("site").safeParse({ ...site, whatsapp: "123" }).success).toBe(false);
    expect(briefingSchemaFor("site").safeParse({ ...site, empresa: "" }).success).toBe(false);
    expect(briefingSchemaFor("site").safeParse({ ...site, paginas: [] }).success).toBe(false);
  });
  it("loja exige tipo de produto e produtos iniciais", () => {
    expect(briefingSchemaFor("loja").safeParse({ ...loja, tipo_produto: "" }).success).toBe(false);
    expect(briefingSchemaFor("loja").safeParse({ ...loja, produtos: "" }).success).toBe(false);
    expect(fieldsOf("loja").map((f) => f.name)).not.toContain("paginas");
  });
  it("recusa opção fora da lista", () => {
    expect(briefingSchemaFor("videos").safeParse({ ...videos, formato: "4:3" }).success).toBe(false);
  });
});

describe("versões", () => {
  const a = briefingSchemaFor("site").parse(site) as BriefingData;
  it("resume o que mudou usando os rótulos", () => {
    const b = { ...a, cores: "Azul e dourado", paginas: ["Início", "Contato", "Serviços"] };
    expect(summarizeChanges("site", a, b)).toBe("Atualizado: Cores e identidade visual, Páginas necessárias");
  });
  it("sem mudança, resumo vazio", () => {
    expect(summarizeChanges("site", a, { ...a })).toBe("");
  });
  it("gera texto corrido com os rótulos", () => {
    expect(describeBriefing("site", a)).toContain("Nome da empresa: Padaria Boa");
  });
});

describe("briefings da Etapa 3", () => {
  const redes = { empresa: "Loja Boa", segmento: "Roupas", descricao: "Loja de roupas", instagram: "@lojaboa", temas_mes: "Promoções de verão", objetivos: ["Vender"], acesso_meta: "Vou autorizar com a orientação da Vecorion", whatsapp: "19991892801" };
  const anuncios = { empresa: "Loja Boa", segmento: "Roupas", descricao: "Anunciar a coleção", regiao: "Indaiatuba", investimento_mensal: "600", plataformas: ["Google", "Instagram"], temas_mes: "Coleção nova", ja_anuncia: "Nunca anunciei", acesso_gestor: "Ainda não tenho conta de anúncio", whatsapp: "19991892801" };
  const robo = { empresa: "Loja Boa", segmento: "Roupas", instagram: "@lojaboa", whatsapp_numero: "19991892801", conexao: "Vou autorizar com a orientação da Vecorion", mensagem_direct: "Oi! Segue o link", mensagem_whatsapp: "Olá! Como posso ajudar?", whatsapp: "19991892801" };
  const curso = { empresa: "Curso de Vendas", segmento: "Vendas", descricao: "Aprenda a vender", modulos: "Módulo 1: começo", material: "Já tenho os vídeos gravados", venda: "Pela minha loja no sistema Vecorion", whatsapp: "19991892801" };

  it("cada serviço novo aceita o próprio briefing", () => {
    expect(briefingSchemaFor("redes-sociais").safeParse(redes).success).toBe(true);
    expect(briefingSchemaFor("gestao-anuncios").safeParse(anuncios).success).toBe(true);
    expect(briefingSchemaFor("robo").safeParse(robo).success).toBe(true);
    expect(briefingSchemaFor("curso").safeParse(curso).success).toBe(true);
  });

  it("gestão exige investimento mensal válido (base dos 20%)", () => {
    expect(briefingSchemaFor("gestao-anuncios").safeParse({ ...anuncios, investimento_mensal: "" }).success).toBe(false);
    expect(briefingSchemaFor("gestao-anuncios").safeParse({ ...anuncios, investimento_mensal: "abc" }).success).toBe(false);
    expect(briefingSchemaFor("gestao-anuncios").safeParse({ ...anuncios, investimento_mensal: "1.500,00" }).success).toBe(true);
  });

  it("nenhum briefing novo pede senha do cliente", () => {
    for (const kind of ["redes-sociais", "gestao-anuncios", "robo", "curso"] as const) {
      const names = fieldsOf(kind).map((f) => f.name);
      expect(names.some((n) => n.includes("senha") || n.includes("password"))).toBe(false);
    }
  });
});
