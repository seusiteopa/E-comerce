/**
 * Serviços da Vecorion e preços definidos (23/12/2026).
 * Valores ainda não definidos ficam como "valor a definir" — nunca inventar.
 * As páginas de vendas próprias de cada serviço entram na Etapa 2/3;
 * por enquanto o índice aponta para as rotas atuais de briefing/contato.
 */
export interface Servico {
  slug: string;
  nome: string;
  resumo: string;
  /** Preço exibido, já formatado. */
  preco: string;
  /** Destaque do primeiro mês, quando é assinatura. */
  primeiroMes?: string;
  href: string;
  cta: string;
}

export const servicos: Servico[] = [
  {
    slug: "loja-virtual",
    nome: "Loja virtual",
    resumo: "Sua loja online completa dentro do sistema Vecorion: catálogo, pedidos, pagamento por Pix e painel de gestão.",
    preco: "R$ 89,90/mês por loja",
    primeiroMes: "1º mês R$ 8,99 (90% OFF)",
    href: "/criar-loja",
    cta: "Começar minha loja",
  },
  {
    slug: "site",
    nome: "Site personalizado",
    resumo: "Site sob medida para a sua empresa, construído pela Vecorion a partir do seu briefing e entregue com link pronto para divulgar.",
    preco: "R$ 29,90/mês por site",
    primeiroMes: "1º mês R$ 2,99 (90% OFF)",
    href: "/pedido/site",
    cta: "Pedir meu site",
  },
  {
    slug: "imagens-videos",
    nome: "Imagens e vídeos",
    resumo: "Pacote fechado conforme o briefing: imagens, banners e vídeos para redes sociais, anúncios e campanhas. Sem mensalidade.",
    preco: "Pacote conforme o briefing",
    href: "/pedido/criativos",
    cta: "Pedir imagens e vídeos",
  },
  {
    slug: "redes-sociais",
    nome: "Redes sociais",
    resumo: "30 Stories, 16 posts e 12 Reels por mês (os mesmos Reels também como Shorts), com produção em lote, agendamento e briefing mensal de temas. Publicação só com a sua autorização, sem pedir sua senha.",
    preco: "R$ 49,90/mês",
    primeiroMes: "1º mês R$ 4,99 (90% OFF)",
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
  { titulo: "Briefing", texto: "Você conta o que precisa, nas perguntas certas de cada serviço." },
  { titulo: "1º mês com 90% OFF", texto: "Paga o primeiro mês com 90% de desconto e já autoriza o Pix Automático no valor normal a partir do 2º mês." },
  { titulo: "Análise e produção", texto: "A Vecorion constrói e você acompanha o status no card do pedido, dentro da sua conta." },
  { titulo: "Entrega no card", texto: "Pronto: link, ícone e material entregues no próprio card, sem você precisar procurar." },
];
