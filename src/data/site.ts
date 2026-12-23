/**
 * Configuração central do site — front-end only nesta etapa.
 * Nenhum destes valores vem de banco de dados ainda (Etapa 9 conecta ao Supabase).
 */

export const siteConfig = {
  name: "Vecorion",
  storeName: "Vecorion",
  tagline: "Tecnologia, produtos e soluções em um só lugar.",
  description:
    "E-commerce da Vecorion: produtos físicos e produtos digitais com tecnologia, inteligência artificial e atendimento próximo às pessoas.",
  url: "https://loja.vecorion.com.br",
};

export const contact = {
  whatsappNumber: "5519991892801",
  whatsappDefaultMessage: "Olá! Vim da loja da Vecorion e gostaria de saber mais.",
  email: "contato@vecorion.com.br",
  phone: "(19) 99189-2801",
  instagram: "https://instagram.com/vecorion",
  instagramFabricio: "https://instagram.com/fabricio.fm1",
  youtube: "https://youtube.com/@Fabricioopa",
};

// Navegação principal sem categorias: categoria vazia/legado não entra no menu.
export const mainNav = [
  { label: "Início", href: "/" },
  { label: "Produtos", href: "/produtos" },
  { label: "Serviços", href: "/servicos" },
  { label: "FAQ", href: "/faq" },
];

export function whatsappHref(message?: string, phoneOverride?: string) {
  const text = encodeURIComponent(message ?? contact.whatsappDefaultMessage);
  return `https://wa.me/${phoneOverride || contact.whatsappNumber}?text=${text}`;
}
