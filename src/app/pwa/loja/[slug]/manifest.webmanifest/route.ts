import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { manifestLoja } from "@/lib/apps/aplicativos";

/**
 * App da loja (Etapa 5): a Loja Vecorion é o modelo instalável; a loja do
 * cliente só ganha manifest instalável quando ele assina o aplicativo
 * ("Transformar em aplicativo") e a assinatura está ativa. Sem assinatura,
 * 404 — visitante continua comprando na web, sem app grátis.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9-]+$/.test(slug)) return new Response("Não encontrado", { status: 404 });
  const service = createSupabaseServiceClient();
  const { data: store } = await service
    .from("stores")
    .select("id, slug, name, description, logo_url, is_platform_owned, status")
    .eq("slug", slug)
    .maybeSingle();
  if (!store || store.status === "encerrada") return new Response("Não encontrado", { status: 404 });
  // Aplicativo gratuito por enquanto (decisão 23/12/2026): toda loja pode instalar.
  // Ícone configurado pelo cliente no app tem prioridade sobre a logo da loja.
  const { data: app } = await service
    .from("client_apps")
    .select("icon_url")
    .eq("store_id", store.id)
    .not("icon_url", "is", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return Response.json(
    manifestLoja({ slug: store.slug, nome: store.name, descricao: store.description, logoUrl: app?.icon_url ?? store.logo_url }),
    {
      headers: {
        "content-type": "application/manifest+json; charset=utf-8",
        "cache-control": "public, max-age=300",
      },
    }
  );
}
