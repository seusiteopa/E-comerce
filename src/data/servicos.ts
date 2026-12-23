/**
 * Serviços da Vecorion e preços definidos (23/12/2026) — fonte única para
 * home, índice /servicos, páginas de vendas e cobrança da contratação.
 * Valores ainda não definidos ficam como "valor a definir" — nunca inventar.
 *
 * Etapa 2: páginas de vendas próprias de loja virtual, site e imagens/vídeos.
 * Os demais serviços ganham a página própria na Etapa 3, reusando o mesmo
 * modelo (campo `pagina`); até lá o card aponta para o contato.
 */

/** 90% OFF no primeiro mês: paga 10% do valor normal, arredondado ao centavo. */
export function primeiroMesCents(mensalCents: number): number {
  return Math.round(mensalCents * 0.1);
}

export function formatarReais(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export interface Servico {
  slug: string;
  nome: string;
  resumo: string;
  /** Preço exibido, já formatado. */
  preco: string;
  /** Destaque do primeiro mês, quando é assinatura. */
  primeiroMes?: string;
  /** Valor mensal normal em centavos (assinaturas com preço definido). */
  mensalCents?: number;
  /** Tipo do projeto/briefing no sistema, quando já existe. */
  kind?: "loja" | "site" | "imagens" | "videos";
  /** Para onde o card leva (página de vendas ou contato). */
  href: string;
  cta: string;
}

export const PRECO_LOJA_CENTS = 8990; // R$ 89,90/mês por loja
export const PRECO_SITE_CENTS = 2990; // R$ 29,90/mês por site
export const PRECO_REDES_CENTS = 4990; // R$ 49,90/mês (página na Etapa 3)

export const servicos: Servico[] = [
  {
    slug: "loja-virtual",
    nome: "Loja virtual",
    resumo: "Sua loja online completa dentro do sistema Vecorion: catálogo, pedidos, pagamento por Pix e painel de gestão.",
    preco: `${formatarReais(PRECO_LOJA_CENTS)}/mês por loja`,
    primeiroMes: `1º mês ${formatarReais(primeiroMesCents(PRECO_LOJA_CENTS))} (90% OFF)`,
    mensalCents: PRECO_LOJA_CENTS,
    kind: "loja",
    href: "/servicos/loja-virtual",
    cta: "Ver a loja virtual",
  },
  {
    slug: "site",
    nome: "Site personalizado",
    resumo: "Site sob medida para a sua empresa, construído pela Vecorion a partir do seu briefing e entregue com link pronto para divulgar.",
    preco: `${formatarReais(PRECO_SITE_CENTS)}/mês por site`,
    primeiroMes: `1º mês ${formatarReais(primeiroMesCents(PRECO_SITE_CENTS))} (90% OFF)`,
    mensalCents: PRECO_SITE_CENTS,
    kind: "site",
    href: "/servicos/site",
    cta: "Ver o site personalizado",
  },
  {
    slug: "imagens-videos",
    nome: "Imagens e vídeos",
    resumo: "Pacote fechado conforme o briefing: imagens, banners e vídeos para redes sociais, anúncios e campanhas. Sem mensalidade.",
    preco: "Pacote conforme o briefing",
    href: "/servicos/imagens-videos",
    cta: "Ver imagens e vídeos",
  },
  {
    slug: "redes-sociais",
    nome: "Redes sociais",
    resumo: "30 Stories, 16 posts e 12 Reels por mês (os mesmos Reels também como Shorts), com produção em lote, agendamento e briefing mensal de temas. Publicação só com a sua autorização, sem pedir sua senha.",
    preco: `${formatarReais(PRECO_REDES_CENTS)}/mês`,
    primeiroMes: `1º mês ${formatarReais(primeiroMesCents(PRECO_REDES_CENTS))} (90% OFF)`,
    mensalCents: PRECO_REDES_CENTS,
    href: "/contato",
    cta: "Falar com a Vecorion",
  },
  {
    slug: "gestao-anuncios",
    nome: "Gestão de anúncios",
    resumo: "Gestão dos seus anúncios no Google, Facebook e Instagram, com briefing mensal. O valor investido em mídia é pago por você, na sua conta; a Vecorion cobra só a gestão.",
    preco: "20% do valor investido",
    primeiroMes: "90% OFF na taxa de gestão do 1º mês",
    href: "/contato",
    cta: "Falar com a Vecorion",
  },
  {
    slug: "curso",
    nome: "Curso online",
    resumo: "Plataforma de cursos dentro do sistema Vecorion, com aulas e módulos e venda pela sua loja.",
    preco: "Valor a definir — falar com a Vecorion",
    href: "/contato",
    cta: "Falar com a Vecorion",
  },
  {
    slug: "robo",
    nome: "Robô Instagram + WhatsApp",
    resumo: "Comentário no seu Reel ou post dispara direct para quem comentou, com proteção anti-spam, e respostas automáticas no WhatsApp. Conexão com autorização do dono, sem senha.",
    preco: "Valor a definir — falar com a Vecorion",
    href: "/contato",
    cta: "Falar com a Vecorion",
  },
];

export const fluxoContratacao = [
  { titulo: "Briefing", texto: "Você conta o que precisa, nas perguntas certas de cada serviço. Fica salvo na sua conta." },
  { titulo: "1º mês com 90% OFF", texto: "Paga o primeiro mês com 90% de desconto no Pix e já autoriza o Pix Automático no valor normal a partir do 2º mês." },
  { titulo: "Análise", texto: "A Vecorion confere o briefing e o pagamento e prepara a produção." },
  { titulo: "Produção", texto: "Construímos o seu serviço e você acompanha o status no card do pedido, dentro da sua conta." },
  { titulo: "Entrega no card", texto: "Pronto: link, ícone e material entregues no próprio card, sem você precisar procurar." },
];

/** Conteúdo da página de vendas própria de um serviço (modelo reusado na Etapa 3). */
export interface PaginaServico {
  slug: string;
  nome: string;
  chamada: string;
  oQueE: string;
  recebe: string[];
  paraQuem: string[];
  /** Assinatura com preço definido; ausente = pacote conforme briefing. */
  mensalCents?: number;
  unidade?: string;
  observacaoPreco: string;
  /** Botões de começo: levam ao briefing específico. */
  comecar: { label: string; href: string }[];
}

export const paginasServicos: PaginaServico[] = [
  {
    slug: "loja-virtual",
    nome: "Loja virtual",
    chamada: "Sua loja online completa, construída pela Vecorion e pronta para vender",
    oQueE:
      "A Vecorion monta a sua loja dentro do sistema: catálogo de produtos, pedidos, pagamento por Pix direto na sua conta e painel para você gerenciar tudo pelo celular. Você preenche o briefing, paga o primeiro mês com 90% OFF e acompanha a construção pelo card do pedido.",
    recebe: [
      "Loja online com link próprio para divulgar no WhatsApp e nas redes",
      "Catálogo de produtos físicos e digitais, com categorias e busca",
      "Pagamento por Pix para os seus clientes, com o dinheiro na sua conta",
      "Painel de gestão: produtos, pedidos, cupons, banners e métricas",
      "Página de cada produto com foto, título e descrição para compartilhar",
      "Entrega no card do pedido, com o link e o ícone da sua loja",
    ],
    paraQuem: [
      "Quem vende pelo WhatsApp e quer um catálogo com pagamento organizado",
      "Quem tem produto físico ou digital e quer vender sem montar tudo sozinho",
      "Quem quer começar com custo baixo: primeiro mês com 90% OFF",
    ],
    mensalCents: PRECO_LOJA_CENTS,
    unidade: "por loja",
    observacaoPreco:
      "Cada loja é uma assinatura: 2 lojas = 2 assinaturas, cada uma com seu primeiro mês com 90% OFF. A loja funciona dentro do sistema Vecorion, sem transferência para fora.",
    comecar: [{ label: "Começar minha loja", href: "/pedido/loja" }],
  },
  {
    slug: "site",
    nome: "Site personalizado",
    chamada: "Um site sob medida para a sua empresa, feito a partir do seu briefing",
    oQueE:
      "A Vecorion constrói o site da sua empresa com as páginas, o visual e os textos que você definir no briefing: apresentação, serviços, galeria, contato e o que mais o seu negócio precisar. Você acompanha a produção e recebe o link pronto para divulgar no card do pedido.",
    recebe: [
      "Site personalizado com as páginas escolhidas no briefing",
      "Visual alinhado à identidade da sua empresa (cores, logotipo e estilo)",
      "Botões de contato e WhatsApp para o cliente falar com você",
      "Link próprio com foto, título e descrição para compartilhar",
      "Briefing salvo na sua conta, com histórico de versões",
      "Entrega no card do pedido, com o link e o ícone do site",
    ],
    paraQuem: [
      "Prestador de serviço que quer ser encontrado e passar confiança",
      "Empresa que hoje só tem rede social e quer um endereço próprio na internet",
      "Quem quer um site sem cuidar da parte técnica",
    ],
    mensalCents: PRECO_SITE_CENTS,
    unidade: "por site",
    observacaoPreco:
      "Cada site é uma assinatura: 2 sites = 2 assinaturas, cada uma com seu primeiro mês com 90% OFF. O site fica no ar dentro do sistema Vecorion, sem transferência para fora.",
    comecar: [{ label: "Pedir meu site", href: "/pedido/site" }],
  },
  {
    slug: "imagens-videos",
    nome: "Imagens e vídeos",
    chamada: "Imagens, banners e vídeos sob medida para a sua marca, em pacote fechado",
    oQueE:
      "Você conta no briefing o que precisa — posts, stories, banners, vídeos para redes sociais, anúncios e campanhas — e a Vecorion fecha um pacote de valor fixo conforme o pedido, sem mensalidade. Aprovado o valor, você paga o pacote no Pix, a Vecorion produz e entrega no card do pedido para você confirmar ou pedir ajuste.",
    recebe: [
      "Peças no formato certo para onde serão usadas (feed, story, anúncio, site)",
      "Visual alinhado à identidade da sua marca",
      "Arquivos entregues e guardados na sua conta, prontos para baixar",
      "Confirmação ou pedido de ajuste pelo próprio card do pedido",
    ],
    paraQuem: [
      "Quem precisa de material para redes sociais e anúncios sem contratar equipe",
      "Loja ou empresa que vai lançar produto, promoção ou campanha",
      "Quem quer um pacote fechado, pagando só pelo que pediu",
    ],
    observacaoPreco:
      "Sem mensalidade: o valor do pacote é fechado conforme o briefing e aparece no seu card para você aprovar e pagar no Pix antes da produção.",
    comecar: [
      { label: "Pedir imagens e banners", href: "/pedido/imagens" },
      { label: "Pedir vídeos", href: "/pedido/videos" },
    ],
  },
];

export function paginaServico(slug: string): PaginaServico | undefined {
  return paginasServicos.find((p) => p.slug === slug);
}
