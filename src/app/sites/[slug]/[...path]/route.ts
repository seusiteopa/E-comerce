import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { SITE_SLUG_RE } from "@/lib/sites/entrega";
import { normalizarCaminhoSite } from "@/lib/sites/arquivos";

/**
 * Arquivos do site hospedado dentro da Vecorion (CSS/JS/imagens), servidos
 * em /sites/<slug>/<arquivo> sem deploy e sem Git. Só com a entrega
 * liberada; content-type correto e nosniff; nada de código de servidor.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string; path: string[] }> },
) {
  const { slug, path } = await params;
  if (!SITE_SLUG_RE.test(slug)) return new Response("Não encontrado", { status: 404 });
  const caminho = normalizarCaminhoSite(path.join("/"));
  if (!caminho) return new Response("Não encontrado", { status: 404 });

  const service = createSupabaseServiceClient();
  const { data: brief } = await service
    .from("service_briefs")
    .select("id")
    .eq("site_slug", slug)
    .not("released_at", "is", null)
    .maybeSingle();
  if (!brief) return new Response("Não encontrado", { status: 404 });

  const { data: file } = await service
    .from("site_files")
    .select("content, content_type, is_base64")
    .eq("brief_id", brief.id)
    .eq("path", caminho)
    .maybeSingle();
  if (!file) return new Response("Não encontrado", { status: 404 });

  const body = file.is_base64 ? Buffer.from(file.content, "base64") : file.content;
  return new Response(body, {
    headers: {
      "content-type": file.content_type,
      "cache-control": "public, max-age=300",
      "x-content-type-options": "nosniff",
    },
  });
}
