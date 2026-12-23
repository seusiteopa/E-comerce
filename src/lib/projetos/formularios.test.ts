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
