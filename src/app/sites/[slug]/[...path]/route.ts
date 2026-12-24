import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { SITE_SLUG_RE } from "@/lib/sites/entrega";
import { normalizarCaminhoSite, reescreverRelativosSite } from "@/lib/sites/arquivos";
import { injetarAppDoSite } from "@/lib/apps/aplicativos";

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
  // Arquivo grande é guardado em pedaços (path#001, #002...): remonta.
  let conteudo = file?.content ?? null;
  let tipo = file;
  if (!file) {
    const { data: partes } = await service
      .from("site_files")
      .select("path, content, content_type, is_base64")
      .eq("brief_id", brief.id)
      .like("path", `${caminho}#%`)
      .order("path", { ascending: true });
    if (!partes || partes.length === 0) return new Response("Não encontrado", { status: 404 });
    conteudo = partes.map((p) => p.content).join("");
    tipo = partes[0];
  }

  // Subpágina HTML: relativos resolvem a partir da pasta dela dentro do slug.
  if (!tipo!.is_base64 && tipo!.content_type.startsWith("text/html")) {
    const pasta = caminho.includes("/") ? caminho.slice(0, caminho.lastIndexOf("/") + 1) : "";
    conteudo = injetarAppDoSite(reescreverRelativosSite(conteudo!, `/sites/${slug}/${pasta}`), slug);
  }
  const body = tipo!.is_base64 ? Buffer.from(conteudo!, "base64") : conteudo!;
  return new Response(body, {
    headers: {
      "content-type": tipo!.content_type,
      "cache-control": "public, max-age=300",
      "x-content-type-options": "nosniff",
    },
  });
}
