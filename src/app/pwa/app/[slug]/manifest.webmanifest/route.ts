import { manifestAppCliente } from "@/lib/apps/aplicativos";
import { appPorSlug } from "@/lib/apps/aplicativos-service";

/**
 * Manifest do aplicativo de um cliente (loja/site transformado): ícone e
 * nome da loja/site dele, abrindo na tela do app (/app/<slug>), que confere
 * a assinatura antes de abrir a loja/site (mesma régua de suspensão).
 */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9-]+$/.test(slug)) return new Response("Não encontrado", { status: 404 });
  const com = await appPorSlug(slug);
  if (!com) return new Response("Não encontrado", { status: 404 });
  return Response.json(
    manifestAppCliente({ slug: com.app.slug, nome: com.app.name, iconUrl: com.app.icon_url }),
    {
      headers: {
        "content-type": "application/manifest+json; charset=utf-8",
        "cache-control": "public, max-age=0, must-revalidate",
      },
    }
  );
}
