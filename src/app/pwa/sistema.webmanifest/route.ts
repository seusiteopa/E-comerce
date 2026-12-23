import { manifestSistema } from "@/lib/apps/aplicativos";

/**
 * App do sistema Vecorion (Etapa 5): PWA instalável da área do cliente
 * (conta, painel, criações, compras, assinaturas e dados), ícone/nome
 * Vecorion, abrindo em tela cheia em /conta. Lojas públicas e compra de
 * visitantes continuam na web, fora do app.
 */
export function GET() {
  return Response.json(manifestSistema(), {
    headers: {
      "content-type": "application/manifest+json; charset=utf-8",
      "cache-control": "public, max-age=0, must-revalidate",
    },
  });
}
