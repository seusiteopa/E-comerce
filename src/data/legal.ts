/**
 * Textos legais da Vecorion (Etapa 1 — 23/12/2026).
 * Fonte única para /termos, /privacidade e as rotas antigas /politicas/*.
 * Refletem o modelo real: assinaturas com 90% OFF no 1º mês, Pix Automático,
 * sem transferência, e-book digital e eletrônico internacional.
 */

export interface LegalSection {
  heading: string;
  paragraphs: string[];
}

export interface LegalDocument {
  title: string;
  description: string;
  updatedAt: string;
  sections: LegalSection[];
}

export const termosDeUso: LegalDocument = {
  title: "Termos de Uso",
  description:
    "Termos de Uso da Vecorion: assinaturas, 90% OFF no primeiro mês, Pix Automático, compra de e-books e eletrônicos, trocas e devoluções.",
  updatedAt: "23 de dezembro de 2026",
  sections: [
    {
      heading: "1. O que é a Vecorion",
      paragraphs: [
        "A Vecorion é uma plataforma online que vende produtos próprios (e-books e eletrônicos) na Loja Vecorion e presta serviços digitais por assinatura ou pacote: loja virtual, site personalizado, curso, imagens, vídeos, redes sociais, gestão de anúncios e robô de atendimento, conforme a página de cada serviço.",
        "Ao criar uma conta, contratar um serviço ou comprar um produto, você concorda com estes Termos de Uso e com a Política de Privacidade.",
      ],
    },
    {
      heading: "2. Sua conta",
      paragraphs: [
        "A conta guarda suas lojas, sites, cursos, imagens, vídeos, compras, downloads, assinaturas e dados de uso. Você é responsável por manter sua senha em segurança e pelos dados informados no cadastro.",
        "Você pode comprar e-books e eletrônicos sem criar conta, informando apenas os dados necessários para a entrega e o pagamento. Criar a conta depois da compra é opcional e ajuda a acompanhar pedidos e downloads.",
      ],
    },
    {
      heading: "3. Assinaturas e 90% OFF no primeiro mês",
      paragraphs: [
        "Serviços por assinatura são cobrados por mês, por item contratado: cada loja, cada site e cada serviço adicional é uma assinatura separada (por exemplo, 2 sites são 2 assinaturas). Os valores de cada serviço estão na página de vendas dele.",
        "Toda assinatura nova tem 90% de desconto no primeiro mês, por assinatura. A partir do segundo mês vale o valor normal da assinatura. Na gestão de anúncios, o desconto é sobre a taxa de gestão do primeiro mês, nunca sobre o valor investido em mídia, que é pago por você, na sua conta de anúncios.",
        "Imagens e vídeos são vendidos em pacote de valor fechado conforme o briefing, sem mensalidade: você aprova o pacote, paga, a Vecorion produz e entrega, e você confirma ou pede ajuste antes da finalização.",
      ],
    },
    {
      heading: "4. Pix Automático, atraso, suspensão e reativação",
      paragraphs: [
        "Ao contratar uma assinatura, você paga o primeiro mês com 90% OFF e, nesse mesmo pagamento, autoriza o Pix Automático recorrente no valor normal a partir do segundo mês. A autorização é feita no seu banco e pode ser cancelada por você a qualquer momento pelos canais do banco ou falando com a Vecorion — o cancelamento vale para as cobranças seguintes.",
        "Se uma cobrança falhar ou atrasar, avisamos dentro do sistema e pelos canais de contato cadastrados (WhatsApp e e-mail), com a opção de pagar e reativar. Persistindo o atraso, o serviço pode ser suspenso até a regularização; após o pagamento, ele é reativado. A suspensão não apaga seus dados de imediato, mas o uso do serviço fica bloqueado enquanto durar o atraso.",
        "Você pode cancelar uma assinatura a qualquer momento. O cancelamento encerra as cobranças futuras e o serviço fica disponível até o fim do período já pago, salvo regra diferente informada na página do serviço.",
      ],
    },
    {
      heading: "5. Briefing, produção e entrega",
      paragraphs: [
        "A contratação segue este fluxo: página do serviço → briefing → pagamento do primeiro mês com 90% OFF e autorização do Pix Automático → análise e produção pela Vecorion → entrega dentro da sua conta, no card do pedido, com status em análise, em produção e pronto/publicado.",
        "Para produzir, a Vecorion pode precisar de acessos autorizados por você (por exemplo, como gerente ou editor nas suas contas de redes sociais e anúncios). Nunca pedimos nem guardamos a sua senha.",
      ],
    },
    {
      heading: "6. Sem transferência de loja, site ou aplicativo",
      paragraphs: [
        "Loja, site, curso e aplicativo criados dentro do sistema Vecorion funcionam dentro do sistema, enquanto a assinatura estiver ativa. Eles não são transferidos para fora da Vecorion: ou você usa dentro do sistema, ou exclui e procura outro lugar. Seus produtos, textos e arquivos que você enviou continuam sendo seus.",
      ],
    },
    {
      heading: "7. E-books e produtos digitais",
      paragraphs: [
        "E-book é entrega digital: após a confirmação do pagamento, o link de download é liberado imediatamente, enviado para o e-mail informado na compra e, para quem tem conta, disponível também na área de downloads. Não há envio físico nem frete para produto digital.",
        "O arquivo é para uso pessoal de quem comprou. Revender, redistribuir ou compartilhar o arquivo publicamente não é permitido.",
      ],
    },
    {
      heading: "8. Eletrônicos e produtos físicos",
      paragraphs: [
        "Os eletrônicos da Loja Vecorion são produtos internacionais, vendidos com frete grátis embutido no preço e prazo de entrega de 4 a 7 semanas, informado na página do produto antes da compra. Você recebe o rastreio para acompanhar a entrega.",
        "Cancelamento antes do envio: reembolso integral pelo mesmo meio de pagamento. Atraso além do prazo máximo informado: você pode pedir o cancelamento e o reembolso.",
      ],
    },
    {
      heading: "9. Arrependimento, defeito e produto diferente",
      paragraphs: [
        "Você pode se arrepender da compra de produto físico em até 7 dias corridos após o recebimento, sem precisar justificar, conforme o Código de Defesa do Consumidor. O produto deve ser devolvido em bom estado, com os acessórios, seguindo as instruções que enviamos. O reembolso é integral, incluindo o frete pago, e o custo da devolução é por conta da Vecorion.",
        "Se o produto chegar com defeito ou diferente do anunciado, avise pelos canais de contato, se possível com foto ou vídeo. A Vecorion resolve com troca, reenvio ou reembolso, sem custo para você.",
        "O reembolso é feito pelo mesmo meio de pagamento: Pix volta via Pix; cartão é estornado pela operadora, nos prazos dela.",
      ],
    },
    {
      heading: "10. Pagamentos",
      paragraphs: [
        "Os pagamentos são processados pelo Mercado Pago. As formas de pagamento aceitas são as exibidas no checkout no momento da compra — hoje, Pix com aprovação imediata. O valor exibido é o valor final cobrado de você.",
        "Dados de cartão, quando esse meio estiver disponível, são digitados no ambiente seguro do processador de pagamento e nunca ficam guardados nos servidores da Vecorion.",
      ],
    },
    {
      heading: "11. Uso aceitável",
      paragraphs: [
        "Você se compromete a não usar a plataforma para atividades ilícitas, não tentar acessar dados de outras pessoas, não sobrecarregar o sistema e não publicar conteúdo que viole direitos de terceiros. Lojas e sites de clientes são de responsabilidade de quem os opera, inclusive pelos produtos e preços anunciados neles.",
      ],
    },
    {
      heading: "12. Alterações e contato",
      paragraphs: [
        "Estes termos podem ser atualizados quando o modelo de serviço mudar. A versão vigente é a publicada nesta página, com a data de atualização. Mudanças que afetem assinaturas ativas são avisadas pelos canais de contato.",
        "Dúvidas sobre estes termos, pedidos, trocas e devoluções: fale pelo WhatsApp ou pelo e-mail de suporte indicados na página de Contato.",
      ],
    },
  ],
};

export const politicaDePrivacidade: LegalDocument = {
  title: "Política de Privacidade",
  description:
    "Política de Privacidade da Vecorion: quais dados coletamos, para que usamos, cookies, Analytics e seus direitos.",
  updatedAt: "23 de dezembro de 2026",
  sections: [
    {
      heading: "1. Dados que coletamos",
      paragraphs: [
        "Conta: nome, e-mail e senha (guardada de forma protegida pelo provedor de autenticação).",
        "Compra sem conta ou com conta: nome, e-mail e telefone para contato e entrega; CPF quando exigido pelo processador de pagamento para liberar a compra; endereço de entrega apenas para produto físico. Para e-book, pedimos só o e-mail de entrega e os dados do pagamento.",
        "Serviços: as respostas dos briefings, arquivos e referências que você envia, e os dados das suas lojas, sites, cursos e mídias criados na plataforma.",
        "Uso da plataforma: páginas visitadas, cliques e eventos de navegação, por meio de cookies e ferramentas de análise, como descrito abaixo.",
      ],
    },
    {
      heading: "2. Para que usamos os dados",
      paragraphs: [
        "Processar pedidos e pagamentos, entregar e-books e produtos físicos, produzir e entregar os serviços contratados, cobrar assinaturas, avisar sobre status de pedido, cobrança, atraso e reativação, responder ao suporte e cumprir obrigações legais e fiscais.",
        "Não vendemos seus dados pessoais. Não usamos seus dados para publicidade de terceiros.",
      ],
    },
    {
      heading: "3. Com quem compartilhamos",
      paragraphs: [
        "Apenas com os fornecedores necessários para operar: processador de pagamentos (Mercado Pago), envio de e-mails transacionais, hospedagem e banco de dados, armazenamento de arquivos e mídia, e ferramentas de análise de uso (Analytics). Cada um recebe só os dados necessários para a sua função.",
        "Dados de pagamento são processados diretamente pelo Mercado Pago; a Vecorion não guarda número de cartão.",
      ],
    },
    {
      heading: "4. Cookies e Analytics",
      paragraphs: [
        "Usamos cookies essenciais para login, carrinho e segurança. Podemos usar ferramentas de análise, como o Google Analytics, para entender visitas, origem do tráfego, cliques e vendas, e melhorar a plataforma e as lojas. Na área do cliente, os dados de uso são mostrados separados por loja/site, e cada cliente vê somente os próprios dados.",
        "Você pode bloquear ou apagar cookies nas configurações do navegador. Cookies essenciais bloqueados podem impedir login e checkout.",
      ],
    },
    {
      heading: "5. Segurança e isolamento",
      paragraphs: [
        "Cada cliente acessa somente os próprios dados; agências acessam somente a carteira de clientes autorizada; o acesso administrativo é restrito. Senhas de contas externas (redes sociais, anúncios, Google) nunca são pedidas nem guardadas — o acesso é feito com autorização sua, como gerente ou editor.",
      ],
    },
    {
      heading: "6. Por quanto tempo guardamos",
      paragraphs: [
        "Dados da conta e dos serviços ficam guardados enquanto a conta existir. Registros de pedidos e pagamentos são mantidos pelo prazo exigido para obrigações contábeis e fiscais, mesmo após a exclusão da conta, sem os dados que não forem mais necessários.",
      ],
    },
    {
      heading: "7. Seus direitos",
      paragraphs: [
        "Você pode pedir acesso, correção, exportação ou exclusão dos seus dados pessoais, e revogar consentimentos, pelos canais da página de Contato. A exclusão da conta também pode ser feita dentro da própria área do cliente, quando disponível. Respondemos dentro dos prazos da Lei Geral de Proteção de Dados (LGPD).",
      ],
    },
    {
      heading: "8. Alterações e contato",
      paragraphs: [
        "Esta política pode ser atualizada; a versão vigente é a desta página, com a data de atualização.",
        "Dúvidas sobre privacidade e dados pessoais: fale pelo WhatsApp ou pelo e-mail de suporte indicados na página de Contato.",
      ],
    },
  ],
};

export const trocasEDevolucao: LegalDocument = {
  title: "Trocas e Devolução",
  description: "Como funcionam arrependimento em 7 dias, defeito, produto diferente e reembolso na Loja Vecorion.",
  updatedAt: "23 de dezembro de 2026",
  sections: [
    {
      heading: "Eletrônicos e produtos físicos",
      paragraphs: [
        "Produto internacional com frete grátis embutido e prazo de entrega de 4 a 7 semanas, com rastreio.",
        "Arrependimento: até 7 dias corridos após o recebimento, sem precisar justificar. Produto devolvido em bom estado, com acessórios, seguindo as instruções enviadas pela Vecorion. Reembolso integral, incluindo o frete pago, com custo de devolução por conta da Vecorion.",
        "Defeito ou produto diferente do anunciado: avise pelos canais de contato, se possível com foto ou vídeo. A Vecorion resolve com troca, reenvio ou reembolso, sem custo para você.",
        "Cancelamento antes do envio: reembolso integral. Atraso além do prazo máximo informado: você pode pedir cancelamento e reembolso. O reembolso volta pelo mesmo meio de pagamento.",
      ],
    },
    {
      heading: "E-books e produtos digitais",
      paragraphs: [
        "A entrega é digital e imediata após a confirmação do pagamento, pelo e-mail informado e na área de downloads de quem tem conta. Se o arquivo não abrir, estiver incompleto ou diferente do anunciado, fale com o suporte: reenviamos o arquivo ou reembolsamos.",
      ],
    },
    {
      heading: "Como pedir",
      paragraphs: [
        "Fale pelo WhatsApp ou pelo e-mail de suporte da página de Contato, informando o número do pedido e o e-mail usado na compra. Respondemos com as instruções de devolução ou a solução do caso.",
      ],
    },
  ],
};
