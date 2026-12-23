import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { ICONES_LOJA_VECORION, manifestLoja } from "@/lib/apps/aplicativos";

/**
 * App da loja (Etapa 5): manifest instalável de qualquer loja ativa,
 * inclusive a Loja Vecorion (modelo) e sem assinatura — o aplicativo é
 * gratuito por enquanto (decisão 23/12/2026), então nunca 404 por falta
 * de assinatura. Só loja inexistente/encerrada responde 404.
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
    manifestLoja({
        slug: store.slug,
        nome: store.name,
        descricao: store.description,
        logoUrl: app?.icon_url ?? store.logo_url,
        // Loja Vecorion sem ícone próprio configurado: ícone aprovado dela.
        iconesProntos: store.is_platform_owned && !app?.icon_url ? ICONES_LOJA_VECORION : undefined,
      }),
    {
      headers: {
        "content-type": "application/manifest+json; charset=utf-8",
        "cache-control": "public, max-age=0, must-revalidate",
      },
    }
  );
}
