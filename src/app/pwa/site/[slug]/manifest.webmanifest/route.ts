import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { manifestSite } from "@/lib/apps/aplicativos";

/**
 * App de um site entregue (/sites/<slug>): manifest próprio, igual ao da
 * loja, para o link abrir no navegador ou no aplicativo do próprio site —
 * nunca dentro do app do sistema Vecorion. Aplicativo gratuito por
 * enquanto (23/12/2026): todo site publicado pode instalar. Só site
 * inexistente/não liberado responde 404.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9-]+$/.test(slug)) return new Response("Não encontrado", { status: 404 });
  const service = createSupabaseServiceClient();
  const { data: brief } = await service
    .from("service_briefs")
    .select("business, name")
    .eq("site_slug", slug)
    .not("released_at", "is", null)
    .maybeSingle();
  let nome = brief?.business?.trim() || brief?.name?.trim() || null;
  if (!nome) {
    const { data: entrega } = await service
      .from("site_deliveries")
      .select("slug")
      .eq("slug", slug)
      .maybeSingle();
    if (!entrega) return new Response("Não encontrado", { status: 404 });
    nome = slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return Response.json(manifestSite({ slug, nome }), {
    headers: {
      "content-type": "application/manifest+json; charset=utf-8",
      "cache-control": "public, max-age=0, must-revalidate",
    },
  });
}
