import { statusAssinatura, type AssinaturaDatas } from "@/lib/billing/assinaturas";

/**
 * Regras puras dos aplicativos (Etapa 5 — 23/12/2026):
 * - App do sistema: PWA da área do cliente (conta, painel, criações,
 *   compras, assinaturas e dados), ícone/nome Vecorion, tela cheia.
 *   Lojas públicas e compra de visitantes continuam na web.
 * - App da Loja Vecorion como modelo: PWA da loja, exemplo do que o
 *   cliente pode ter ao transformar a loja/site dele em aplicativo.
 * - "Transformar em aplicativo": assinatura mensal adicional por loja/site
 *   (valor configurável; vazio = "valor a definir", não cobra; 90% OFF no
 *   1º mês), PWA instalável com ícone/nome da loja/site, pedido de APK
 *   para baixar pelo navegador e Play Store opcional com taxa única.
 *   Sem transferência de loja/site/app em nenhum caso.
 */

export interface ManifestIcon {
  src: string;
  sizes: string;
  type: string;
  purpose?: string;
}

export interface WebManifest {
  id: string;
  name: string;
  short_name: string;
  description: string;
  lang: string;
  start_url: string;
  scope: string;
  display: "standalone";
  // Captura de links (Android/Chrome): "preferred" = link dentro do escopo
  // abre neste aplicativo; "not-preferred" = nunca captura, abre fora.
  handle_links: "preferred" | "not-preferred";
  orientation: "portrait";
  background_color: string;
  theme_color: string;
  icons: ManifestIcon[];
  shortcuts?: { name: string; short_name?: string; url: string; description?: string }[];
}

/** Ícones oficiais da Vecorion já existentes em public/icons. */
export const ICONES_VECORION: ManifestIcon[] = [
  { src: "/icons/icon-72x72.png", sizes: "72x72", type: "image/png" },
  { src: "/icons/icon-96x96.png", sizes: "96x96", type: "image/png" },
  { src: "/icons/icon-128x128.png", sizes: "128x128", type: "image/png" },
  { src: "/icons/icon-144x144.png", sizes: "144x144", type: "image/png" },
  { src: "/icons/icon-152x152.png", sizes: "152x152", type: "image/png" },
  { src: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
  { src: "/icons/icon-384x384.png", sizes: "384x384", type: "image/png" },
  { src: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png", purpose: "any" },
  { src: "/icons/icon-maskable-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
];

/** Nome curto do ícone na tela inicial (até ~12 caracteres sem cortar feio). */
export function nomeCurtoApp(nome: string): string {
  const limpo = nome.trim().replace(/\s+/g, " ");
  if (limpo.length <= 12) return limpo;
  const primeira = limpo.split(" ")[0];
  return primeira.length >= 3 && primeira.length <= 12 ? primeira : limpo.slice(0, 12).trim();
}

/** App do sistema: abre na área do cliente, em tela cheia, identidade Vecorion. */
export function manifestSistema(): WebManifest {
  return {
    // Identidade NOVA v2 (23/12/2026, noite): o ícone instalado antes da
    // separação de escopos ficou com scope "/" no celular e o Chrome NÃO
    // atualiza scope/id de aplicativo já instalado — ele capturava a loja
    // pra dentro do app do sistema. Com id novo, instalar de novo cria o
    // aplicativo certo (escopo só /conta); o ícone antigo deve ser apagado.
    id: "/conta?app=sistema2",
    name: "Vecorion",
    short_name: "Vecorion",
    description:
      "Aplicativo Vecorion: sua conta, lojas, sites, criações, compras, assinaturas e dados num só lugar.",
    lang: "pt-BR",
    start_url: "/conta?app=sistema2",
    // Escopo só da conta: loja pública abre no navegador ou no app próprio da loja, nunca dentro do app do sistema.
    scope: "/conta",
    display: "standalone",
    // O app do sistema nunca captura link: loja/site abre fora dele.
    handle_links: "not-preferred",
    orientation: "portrait",
    background_color: "#0A0E17",
    theme_color: "#173F82",
    icons: ICONES_VECORION,
    shortcuts: [
      { name: "Minhas lojas", url: "/conta/lojas", description: "Suas lojas e o painel de cada uma" },
      { name: "Minhas assinaturas", url: "/conta/assinaturas", description: "Assinaturas, valores e próxima cobrança" },
      { name: "Compras e downloads", url: "/conta/pedidos", description: "Suas compras e downloads" },
      { name: "Dados e visitas", url: "/conta/analytics", description: "Visitas, cliques e vendas" },
    ],
  };
}

/**
 * App de uma loja (a Loja Vecorion é o modelo; a do cliente, quando ele
 * assina o aplicativo). Ícone da própria loja quando houver logo; sem logo,
 * ícone Vecorion — nunca inventar identidade.
 */
export const ICONES_LOJA_VECORION: ManifestIcon[] = [
  { src: "/icons/loja-vecorion-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
  { src: "/icons/loja-vecorion-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
  { src: "/icons/loja-vecorion-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
];

export function manifestLoja(params: {
  slug: string;
  nome: string;
  descricao?: string | null;
  logoUrl?: string | null;
  iconesProntos?: ManifestIcon[];
}): WebManifest {
  const base = `/lojas/${params.slug}`;
  return {
    // Identidade nova (ver manifestSistema): força instalação separada do
    // ícone antigo que abria dentro do app do sistema.
    id: `${base}?app=loja2`,
    name: params.nome,
    short_name: nomeCurtoApp(params.nome),
    description: params.descricao?.trim() || `Compre na ${params.nome} pelo aplicativo.`,
    lang: "pt-BR",
    start_url: `${base}?app=loja2`,
    scope: base,
    display: "standalone",
    // Link da loja abre no aplicativo da loja (nunca no do sistema).
    handle_links: "preferred",
    orientation: "portrait",
    background_color: "#0A0E17",
    theme_color: "#173F82",
    icons: params.iconesProntos ?? (params.logoUrl
      ? [
          { src: params.logoUrl, sizes: "192x192", type: "image/png", purpose: "any" },
          { src: params.logoUrl, sizes: "512x512", type: "image/png", purpose: "any" },
          ...ICONES_VECORION.slice(-2),
        ]
      : ICONES_VECORION),
    shortcuts: [
      { name: "Catálogo", url: `${base}/catalogo`, description: "Todos os produtos" },
      { name: "Carrinho", url: `${base}/carrinho`, description: "Seu carrinho de compras" },
      { name: "Minha conta", url: `${base}/minha-conta`, description: "Pedidos, downloads e rastreio nesta loja" },
    ],
  };
}

/** App de um cliente (loja ou site transformado): abre na tela do app, que confere a assinatura. */
export function manifestAppCliente(params: {
  slug: string;
  nome: string;
  iconUrl?: string | null;
}): WebManifest {
  return {
    id: `/app/${params.slug}?app=cliente2`,
    name: params.nome,
    short_name: nomeCurtoApp(params.nome),
    description: `Aplicativo da ${params.nome}, dentro do sistema Vecorion.`,
    lang: "pt-BR",
    start_url: `/app/${params.slug}?app=cliente2`,
    scope: `/app/${params.slug}`,
    display: "standalone",
    handle_links: "preferred",
    orientation: "portrait",
    background_color: "#0A0E17",
    theme_color: "#173F82",
    icons: params.iconUrl
      ? [
          { src: params.iconUrl, sizes: "192x192", type: "image/png", purpose: "any" },
          { src: params.iconUrl, sizes: "512x512", type: "image/png", purpose: "any" },
          { src: params.iconUrl, sizes: "512x512", type: "image/png", purpose: "maskable" },
        ]
      : ICONES_VECORION,
  };
}


/**
 * App de um site entregue (/sites/<slug>): manifest próprio, igual ao da
 * loja. Sem ele, o site não tinha identidade de aplicativo e o ícone
 * antigo do sistema (escopo "/") capturava o link pra dentro do app do
 * sistema Vecorion — foi o que aconteceu com o site do eletricista em
 * 24/12/2026. Com manifest próprio, o link abre no navegador ou no
 * aplicativo do próprio site, nunca no do sistema.
 */
export function manifestSite(params: { slug: string; nome: string }): WebManifest {
  const base = `/sites/${params.slug}`;
  return {
    id: `${base}?app=site2`,
    name: params.nome,
    short_name: nomeCurtoApp(params.nome),
    description: `Site da ${params.nome}, dentro do sistema Vecorion.`,
    lang: "pt-BR",
    start_url: `${base}?app=site2`,
    scope: base,
    display: "standalone",
    handle_links: "preferred",
    orientation: "portrait",
    background_color: "#0A0E17",
    theme_color: "#173F82",
    icons: ICONES_VECORION,
  };
}

/**
 * Trava anti-captura do site entregue (HTML cru, sem PwaManager): declara
 * o manifest do próprio site e, se a página abrir em tela cheia dentro de
 * OUTRO aplicativo (o do sistema, ícone antigo de escopo "/"), mostra um
 * botão para abrir no navegador. Dentro do aplicativo do próprio site
 * (start_url com ?app=site2) nada aparece. Não duplica se já houver
 * manifest declarado pelo próprio site/app assinado.
 */
export function injetarAppDoSite(html: string, slug: string): string {
  const manifest = /rel=["']manifest["']/i.test(html)
    ? ""
    : `<link rel="manifest" href="/pwa/site/${slug}/manifest.webmanifest"><meta name="theme-color" content="#173F82">`;
  const trava = `<script>(function(){try{var q=new URLSearchParams(location.search);if(q.get("app")==="site2"){sessionStorage.setItem("vecorion-site-app","1");return;}var telaCheia=window.matchMedia("(display-mode: standalone)").matches||window.navigator.standalone===true;if(!telaCheia||sessionStorage.getItem("vecorion-site-app"))return;var a=document.createElement("a");a.href=location.href;a.target="_blank";a.rel="noopener noreferrer";a.textContent="Abrir este site no navegador";a.style.cssText="position:fixed;left:16px;right:16px;bottom:16px;z-index:99999;background:#173F82;color:#fff;text-align:center;padding:14px;border-radius:14px;font:600 15px system-ui,sans-serif;text-decoration:none;box-shadow:0 8px 24px rgba(0,0,0,.35)";document.addEventListener("DOMContentLoaded",function(){document.body.appendChild(a);});}catch(e){}})();</script>`;
  const injecao = manifest + trava;
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${injecao}</head>`) : injecao + html;
}

/** Slug da vitrine pública em /lojas/<slug>/...; painel (/admin) não é vitrine. */
export function slugLojaPublica(pathname: string): string | null {
  const m = pathname.match(/^\/lojas\/([a-z0-9-]+)(\/.*)?$/);
  if (!m) return null;
  const resto = m[2] ?? "";
  if (resto === "/admin" || resto.startsWith("/admin/")) return null;
  return m[1];
}

function areaSistema(pathname: string): boolean {
  return (
    pathname === "/conta" || pathname.startsWith("/conta/") ||
    pathname === "/plataforma" || pathname.startsWith("/plataforma/") ||
    pathname === "/admin" || pathname.startsWith("/admin/") ||
    pathname === "/parceiro" || pathname.startsWith("/parceiro/") ||
    /^\/lojas\/[a-z0-9-]+\/admin(\/|$)/.test(pathname)
  );
}

/**
 * Dentro de um aplicativo instalado, este destino tem de abrir FORA dele?
 * Regra do Fabricio: loja abre no aplicativo da própria loja (se a pessoa
 * tiver) ou no navegador — nunca dentro do app do sistema Vecorion, seja
 * qual for a loja. Vale também ao contrário (sistema não abre dentro do
 * app da loja) e entre lojas diferentes. Navegação dentro da mesma loja,
 * do mesmo app de cliente e dentro das áreas do sistema continua dentro.
 */
export function deveAbrirForaDoAppInstalado(atual: string, alvo: string): boolean {
  const lojaAlvo = slugLojaPublica(alvo);
  if (lojaAlvo) return slugLojaPublica(atual) !== lojaAlvo;
  if (alvo === "/vitrine" || alvo.startsWith("/vitrine/")) {
    return !(atual === "/vitrine" || atual.startsWith("/vitrine/"));
  }
  const appAlvo = alvo.match(/^\/app\/([a-z0-9-]+)/)?.[1];
  if (appAlvo) return atual.match(/^\/app\/([a-z0-9-]+)/)?.[1] !== appAlvo;
  const siteAlvo = alvo.match(/^\/sites\/([a-z0-9-]+)/)?.[1];
  if (siteAlvo) return atual.match(/^\/sites\/([a-z0-9-]+)/)?.[1] !== siteAlvo;
  if (areaSistema(alvo)) {
    // Painel/conta só ficam dentro a partir do próprio sistema (ou da web
    // pública da plataforma); a partir de uma loja/app, abrem fora dela.
    return Boolean(slugLojaPublica(atual)) || atual.startsWith("/app/") ||
      atual === "/vitrine" || atual.startsWith("/vitrine/") || atual.startsWith("/sites/");
  }
  // Página pública da plataforma (home, serviços, login...): fora do app
  // da loja/app do cliente; dentro do app do sistema pode ficar.
  return Boolean(slugLojaPublica(atual)) || atual.startsWith("/app/");
}

export type AppEstado =
  | "aguardando_valor"
  | "aguardando_pagamento"
  | "ativo"
  | "atrasado"
  | "suspenso"
  | "cancelado";

export const APP_ESTADO_LABEL: Record<AppEstado, string> = {
  aguardando_valor: "Valor a definir — nada cobrado por enquanto",
  aguardando_pagamento: "Aguardando pagamento do 1º mês (90% OFF)",
  ativo: "Aplicativo ativo",
  atrasado: "Mensalidade do app atrasada",
  suspenso: "Aplicativo suspenso por atraso",
  cancelado: "Aplicativo cancelado",
};

/**
 * Estado do aplicativo derivado da assinatura dele (mesma régua da Etapa 4).
 * Sem assinatura = aplicativo gratuito por enquanto (decisão 23/12/2026):
 * ativo e liberado para baixar/instalar, nada cobrado. Quando a cobrança
 * voltar, quem transformar ganha assinatura e segue a régua de atraso.
 */
export function estadoDoApp(
  assinatura: AssinaturaDatas | null | undefined,
  today: string,
  opts: { suspendAfterDays?: number } = {}
): AppEstado {
  if (!assinatura) return "ativo"; // gratuito por enquanto
  const status = statusAssinatura(assinatura, today, opts);
  if (status === "aguardando_pagamento") return "aguardando_pagamento";
  if (status === "atrasada") return "atrasado";
  if (status === "suspensa") return "suspenso";
  if (status === "cancelada") return "cancelado";
  return "ativo";
}

/** O app abre a loja/site (pago e em dia, ou atrasado dentro da tolerância). */
export function appLiberado(estado: AppEstado): boolean {
  return estado === "ativo" || estado === "atrasado";
}

export const APK_STATUS_LABEL: Record<string, string> = {
  nao_solicitado: "APK ainda não solicitado",
  solicitado: "APK solicitado — aguardando aprovação da Vecorion",
  em_geracao: "Aprovado — gerando o arquivo APK",
  pronto: "APK pronto para baixar",
};

export const PLAY_STORE_STATUS_LABEL: Record<string, string> = {
  nao_solicitado: "Play Store ainda não solicitada",
  aguardando_valor: "Taxa da Play Store a definir — nada cobrado por enquanto",
  aguardando_pagamento: "Aguardando pagamento da taxa única da Play Store",
  solicitado: "Publicação na Play Store solicitada",
  em_publicacao: "Em publicação na Play Store",
  publicado: "Publicado na Play Store",
};

export const DOMINIO_STATUS_LABEL: Record<string, string> = {
  aguardando_dns: "Aguardando apontamento DNS",
  aguardando_configuracao: "DNS recebido — aguardando configuração da Vecorion",
  ativo: "Domínio próprio ativo",
  recusado: "Domínio não aprovado — fale com a Vecorion",
};

/** Slug do aplicativo a partir do nome da loja/site (endereço /app/<slug>). */
export function slugDoApp(nome: string, sufixo: string): string {
  const base = nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
  const limpo = base.length >= 3 ? base : `app-${base || "vecorion"}`;
  return `${limpo}-${sufixo.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8)}`;
}

/**
 * Normaliza e valida um domínio informado pelo cliente.
 * Aceita "minhaloja.com.br", "www.minhaloja.com.br" ou com https:// na frente.
 * Retorna o domínio sem www (a forma cadastrada), ou null se inválido.
 */
export function normalizarDominio(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let dominio = raw.trim().toLowerCase();
  dominio = dominio.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/:\d+$/, "");
  dominio = dominio.replace(/^www\./, "").replace(/\.$/, "");
  if (dominio.length < 4 || dominio.length > 253) return null;
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(dominio)) return null;
  const tld = dominio.split(".").pop() ?? "";
  if (!/^[a-z]{2,}$/.test(tld)) return null;
  // Domínios da própria plataforma não podem ser cadastrados por cliente.
  if (dominio === "vecorion.netlify.app" || dominio.endsWith(".netlify.app")) return null;
  return dominio;
}

export interface RegistroDns {
  tipo: string;
  nome: string;
  valor: string;
  observacao: string;
}

/**
 * Instruções de apontamento DNS do domínio próprio. A loja/site continua
 * dentro do sistema Vecorion e o endereço atual segue funcionando até a
 * Vecorion ativar o domínio (depois de adicionar o domínio no Netlify).
 */
export function instrucoesDns(dominio: string): RegistroDns[] {
  return [
    {
      tipo: "CNAME",
      nome: "www",
      valor: "vecorion.netlify.app",
      observacao: `Aponta www.${dominio} para o sistema Vecorion.`,
    },
    {
      tipo: "A ou ALIAS/ANAME",
      nome: "@ (raiz)",
      valor: "Conforme o painel do Netlify indicar ao adicionar o domínio",
      observacao:
        "No domínio raiz alguns provedores usam ALIAS/ANAME; se o seu só aceita registro A, a Vecorion confirma o endereço exato na ativação.",
    },
  ];
}
