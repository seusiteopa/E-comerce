/**
 * Serviços da Vecorion e preços definidos (23/12/2026) — fonte única para
 * home, índice /servicos, páginas de vendas e cobrança da contratação.
 * Valores ainda não definidos ficam como "valor a definir" — nunca inventar.
 *
 * Etapa 3: todos os serviços têm página de vendas própria no mesmo modelo.
 * Robô e curso têm preço configurável no painel (tabela platform_service_prices):
 * enquanto estiver vazio, exibem "valor a definir" e nada é cobrado.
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
  kind?: "loja" | "restaurante" | "site" | "imagens" | "videos" | "redes-sociais" | "gestao-anuncios" | "robo" | "curso" | "app";
  /** Serviço de preço configurável no painel (robô/curso/app). */
  configuravel?: "robo" | "curso" | "app" | "restaurante";
  /** Para onde o card leva (página de vendas ou contato). */
  href: string;
  cta: string;
}

export const PRECO_LOJA_CENTS = 8990; // R$ 89,90/mês por loja
export const PRECO_SITE_CENTS = 2990; // R$ 29,90/mês por site
export const PRECO_REDES_CENTS = 4990; // R$ 49,90/mês
/** Gestão de anúncios: 20% do investimento mensal em mídia do cliente. */
export const GESTAO_PERCENTUAL = 0.2;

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
    slug: "restaurante",
    nome: "Sistema para restaurante e lanchonete",
    resumo: "Cardápio online com carrinho e pedidos de comida, entrega ou retirada, banners, logo e aplicativo instalável direto no celular do cliente. Sistema próprio para restaurante, separado da loja.",
    preco: "Valor a definir — falar com a Vecorion",
    kind: "restaurante",
    configuravel: "restaurante",
    href: "/servicos/restaurante",
    cta: "Ver o sistema de restaurante",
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
    kind: "redes-sociais",
    href: "/servicos/redes-sociais",
    cta: "Ver redes sociais",
  },
  {
    slug: "gestao-anuncios",
    nome: "Gestão de anúncios",
    resumo: "Gestão dos seus anúncios no Google, Facebook e Instagram, com briefing mensal. O valor investido em mídia é pago por você, na sua conta; a Vecorion cobra só a gestão.",
    preco: "20% do valor investido",
    primeiroMes: "90% OFF na taxa de gestão do 1º mês",
    kind: "gestao-anuncios",
    href: "/servicos/gestao-anuncios",
    cta: "Ver gestão de anúncios",
  },
  {
    slug: "curso",
    nome: "Curso online",
    resumo: "Plataforma de cursos dentro do sistema Vecorion, com aulas e módulos e venda pela sua loja.",
    preco: "Valor a definir — falar com a Vecorion",
    kind: "curso",
    configuravel: "curso",
    href: "/servicos/curso",
    cta: "Ver o curso online",
  },
  {
    slug: "aplicativo",
    nome: "Aplicativo da sua loja ou site",
    resumo: "Transforme sua loja ou site em aplicativo instalável no celular, com ícone e nome próprios, em tela cheia. Gratuito por enquanto, com APK para baixar pelo navegador e Play Store opcional.",
    preco: "Gratuito por enquanto",
    kind: "app",
    configuravel: "app",
    href: "/servicos/aplicativo",
    cta: "Ver o aplicativo",
  },
  {
    slug: "robo",
    nome: "Robô Instagram + WhatsApp",
    resumo: "Comentário no seu Reel ou post dispara direct para quem comentou, com proteção anti-spam, e respostas automáticas no WhatsApp. Conexão com autorização do dono, sem senha.",
    preco: "Valor a definir — falar com a Vecorion",
    kind: "robo",
    configuravel: "robo",
    href: "/servicos/robo",
    cta: "Ver o robô",
  },
];

/**
 * Preço exibido no card (home e /servicos). Para robô/curso, usa o valor
 * configurado no painel quando existir; vazio = "valor a definir".
 */
export function precoCard(
  servico: Servico,
  configurados: Partial<Record<"robo" | "curso" | "app" | "restaurante", number | null>> = {}
): { preco: string; primeiroMes?: string } {
  if (servico.configuravel) {
    const cents = configurados[servico.configuravel];
    if (cents && cents > 0) {
      return {
        preco: `${formatarReais(cents)}/mês`,
        primeiroMes: `1º mês ${formatarReais(primeiroMesCents(cents))} (90% OFF)`,
      };
    }
  }
  return { preco: servico.preco, primeiroMes: servico.primeiroMes };
}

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
  /** Assinatura com preço definido; ausente = pacote/percentual/configurável. */
  mensalCents?: number;
  /** Como o preço é apresentado: assinatura fixa, pacote, 20% do investimento ou configurável no painel. */
  precoTipo?: "assinatura" | "pacote" | "percentual" | "configuravel";
  /** Serviço de preço configurável (robô/curso/app): valor vem do painel. */
  configuravel?: "robo" | "curso" | "app" | "restaurante";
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
    slug: "restaurante",
    nome: "Sistema para restaurante e lanchonete",
    chamada: "Cardápio online e pedidos de comida, num sistema feito para restaurante",
    oQueE:
      "Serviço separado da loja virtual: quem tem restaurante ou lanchonete cria um sistema já voltado para comida, e configura do seu jeito — cardápio por categorias, carrinho, banners, logo, informações do comércio, região atendida, entrega ou retirada, tempo de preparo, pedido mínimo e taxa de entrega. O cliente pede pelo link e baixa o aplicativo direto no celular, sem arquivo e sem aviso de aplicativo nocivo.",
    recebe: [
      "Cardápio online com categorias, fotos, adicionais e carrinho",
      "Pedidos de comida com entrega ou retirada e pagamento por Pix na sua conta",
      "Banners, logo, cores e informações do seu comércio",
      "Região/bairros atendidos, tempo de preparo, pedido mínimo e taxa de entrega configuráveis",
      "Painel pelo celular: cardápio, pedidos, horário de funcionamento e impressão de cupom (cozinha e motoboy)",
      "Botão baixar aplicativo direto, sem APK e sem aviso nocivo",
    ],
    paraQuem: [
      "Restaurante, lanchonete e delivery que hoje vende só pelo WhatsApp",
      "Quem quer cardápio com pedido e pagamento organizados, sem depender de aplicativo de terceiros",
      "Quem já tem loja na Vecorion e quer o restaurante como serviço separado",
    ],
    precoTipo: "configuravel",
    configuravel: "restaurante",
    unidade: "por restaurante",
    observacaoPreco:
      "Cada restaurante é uma assinatura própria, separada da loja. O valor mensal é definido pela Vecorion; enquanto estiver em definição, nada é cobrado.",
    comecar: [{ label: "Criar meu restaurante", href: "/criar-restaurante" }],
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
  {
    slug: "redes-sociais",
    nome: "Redes sociais",
    chamada: "30 Stories, 16 posts e 12 Reels por mês, produzidos em lote e agendados para você",
    oQueE:
      "A Vecorion produz e agenda o conteúdo das suas redes: 30 Stories, 16 posts e 12 Reels por mês — os mesmos Reels também como Shorts no YouTube. Todo mês você define os temas no briefing mensal, acompanha o calendário do que será publicado no card do pedido e a publicação só acontece com a sua autorização, sem você passar sua senha: o acesso é como gerente/editor nas ferramentas oficiais (Meta Business Suite, YouTube Studio e Google/Maps).",
    recebe: [
      "30 Stories, 16 posts e 12 Reels por mês (Reels também publicados como Shorts)",
      "Produção em lote e agendamento, sem você precisar postar todo dia",
      "Briefing inicial e briefing mensal de temas, salvo na sua conta",
      "Calendário do que será publicado, visível no card do pedido",
      "Publicação só com a sua autorização, sem pedir sua senha",
      "Acessos autorizados registrados no sistema (nunca guardamos sua senha)",
    ],
    paraQuem: [
      "Quem sabe que precisa postar, mas não tem tempo de produzir todo dia",
      "Loja ou prestador de serviço que quer presença constante nas redes",
      "Quem quer conteúdo planejado por temas do mês, não post solto",
    ],
    mensalCents: PRECO_REDES_CENTS,
    precoTipo: "assinatura",
    observacaoPreco:
      "Assinatura mensal com 90% OFF no primeiro mês. A publicação usa acesso autorizado por você nas ferramentas oficiais (gerente/editor) — sua senha nunca é pedida nem guardada.",
    comecar: [{ label: "Começar minhas redes sociais", href: "/pedido/redes-sociais" }],
  },
  {
    slug: "gestao-anuncios",
    nome: "Gestão de anúncios",
    chamada: "Anúncios no Google, Facebook e Instagram gerenciados pela Vecorion",
    oQueE:
      "A Vecorion cuida das suas campanhas no Google, Facebook e Instagram: briefing inicial e mensal para definir oferta, público e região, criação e acompanhamento dos anúncios e registro das contas no seu card. A conta de anúncio e o pagamento da mídia são seus — a Vecorion entra como gestor autorizado, sem pedir sua senha.",
    recebe: [
      "Gestão de campanhas no Google, Facebook e Instagram",
      "Briefing inicial e briefing mensal (oferta, público, região e temas)",
      "Taxa de gestão calculada automaticamente: 20% do investimento mensal",
      "Contas de anúncio e acesso de gestor registrados no sistema, sem senha",
      "Acompanhamento pelo card do pedido, na sua conta",
    ],
    paraQuem: [
      "Quem quer anunciar, mas não sabe configurar campanha",
      "Loja ou serviço local que quer aparecer para quem está procurando",
      "Quem já anuncia e quer alguém cuidando da gestão todo mês",
    ],
    precoTipo: "percentual",
    observacaoPreco:
      "A Vecorion cobra só a gestão: 20% do valor que você investir em mídia, com 90% OFF nessa taxa no primeiro mês. O investimento em anúncios é separado e pago por você, direto na sua conta de anúncio — o desconto nunca é sobre a mídia.",
    comecar: [{ label: "Começar a gestão de anúncios", href: "/pedido/gestao-anuncios" }],
  },
  {
    slug: "aplicativo",
    nome: "Aplicativo da sua loja ou site",
    chamada: "Sua loja ou site virando aplicativo no celular do cliente",
    oQueE:
      "Quem já tem loja ou site no sistema Vecorion pode transformar cada um em aplicativo instalável: ícone e nome da sua marca na tela inicial, abertura em tela cheia e o mesmo conteúdo da loja/site, sempre atualizado. Por enquanto é gratuito para quem já tem loja ou site no sistema. A Loja Vecorion já funciona assim e serve de modelo.",
    recebe: [
      "Aplicativo instalável (PWA) com ícone e nome da sua loja ou site",
      "Abertura em tela cheia, direto na sua loja ou site",
      "Pedido de APK para baixar direto pelo navegador, sem Play Store",
      "Play Store opcional: taxa única de publicação, com a Vecorion publicando manualmente na conta de desenvolvedor dela",
      "Aplicativo gratuito por enquanto, sem mensalidade do app",
      "Domínio próprio da loja/site com instruções de apontamento DNS",
    ],
    paraQuem: [
      "Loja que vende pelo celular e quer estar na tela inicial do cliente",
      "Prestador de serviço que quer o site como aplicativo da empresa",
      "Quem quer aplicativo sem contratar desenvolvimento separado",
    ],
    precoTipo: "configuravel",
    configuravel: "app",
    unidade: "por loja/site",
    observacaoPreco:
      "Gratuito por enquanto: é só transformar no card da sua loja/site e instalar pelo navegador, sem pagamento. A publicação na Play Store é opcional, com taxa única à parte, e o aplicativo continua dentro do sistema Vecorion, sem transferência para fora.",
    comecar: [
      { label: "Transformar minha loja", href: "/conta/lojas" },
      { label: "Transformar meu site", href: "/conta/sites" },
    ],
  },
  {
    slug: "robo",
    nome: "Robô Instagram + WhatsApp",
    chamada: "Comentou no seu Reel ou post, recebeu direct. E o WhatsApp respondendo sozinho",
    oQueE:
      "O robô da Vecorion envia direct para quem comenta no seu Reel ou post — com proteção anti-spam e intervalo mínimo por pessoa configurável, para não virar spam — e responde automaticamente no WhatsApp com as mensagens que você definir no briefing. A conexão das contas é feita com autorização do dono, sem senha, e o estado do seu robô fica visível no card: configurado, conectado e testado são etapas separadas — ele só é considerado funcionando depois de um teste real registrado.",
    recebe: [
      "Direct automático para quem comenta no seu Reel ou post",
      "Proteção anti-spam com intervalo mínimo por pessoa configurável",
      "Respostas automáticas no WhatsApp com as suas mensagens",
      "Briefing com perfis, número, mensagens e palavras de ativação",
      "Conexão com autorização do dono, sem pedir sua senha",
      "Estado honesto no card: configurado / conectado / testado",
    ],
    paraQuem: [
      "Quem usa comentário como chamada para direct e perde tempo respondendo um por um",
      "Quem recebe as mesmas perguntas no WhatsApp todo dia",
      "Quem quer atender rápido sem ficar preso no celular",
    ],
    precoTipo: "configuravel",
    configuravel: "robo",
    observacaoPreco:
      "Valor mensal definido pela Vecorion no painel. Enquanto estiver como \u201cvalor a definir\u201d, você pode enviar o briefing e nada é cobrado. Definido o valor, vale o 90% OFF no primeiro mês da assinatura.",
    comecar: [{ label: "Pedir meu robô", href: "/pedido/robo" }],
  },
  {
    slug: "curso",
    nome: "Curso online",
    chamada: "Seu curso com aulas e módulos dentro do sistema Vecorion, vendido pela sua loja",
    oQueE:
      "A Vecorion monta a estrutura do seu curso dentro do sistema: módulos e aulas organizados, página de venda e venda pela sua loja, com o aluno acessando o conteúdo na própria conta. Você conta no briefing o tema, os módulos, as aulas e como quer vender, acompanha a produção pelo card do pedido e recebe a entrega nele.",
    recebe: [
      "Estrutura de curso com módulos e aulas dentro do sistema Vecorion",
      "Venda do curso pela sua loja, com pagamento por Pix para os alunos",
      "Área do aluno na conta dele, com acesso às aulas compradas",
      "Briefing salvo na sua conta, com histórico de versões",
      "Entrega no card do pedido, com o link do curso",
    ],
    paraQuem: [
      "Quem tem conhecimento para ensinar e quer vender sem montar plataforma sozinho",
      "Profissional que quer transformar atendimento em curso gravado",
      "Quem já vende pela loja e quer acrescentar um curso ao catálogo",
    ],
    precoTipo: "configuravel",
    configuravel: "curso",
    observacaoPreco:
      "Valor definido pela Vecorion no painel. Enquanto estiver como \u201cvalor a definir\u201d, você pode enviar o briefing e nada é cobrado. Definido o valor, vale o 90% OFF no primeiro mês da assinatura.",
    comecar: [{ label: "Criar meu curso", href: "/pedido/curso" }],
  },
];

export function paginaServico(slug: string): PaginaServico | undefined {
  return paginasServicos.find((p) => p.slug === slug);
}
