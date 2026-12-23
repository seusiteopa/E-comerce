import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/ui/Container";
import { requirePlatformPage } from "@/lib/platform";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

export const metadata: Metadata = { title: "Entregas geradas", robots: { index: false, follow: false } };

const TIPOS = {
  imagens: { titulo: "Imagens geradas", kinds: ["imagens"] },
  videos: { titulo: "Vídeos gerados", kinds: ["videos"] },
  curso: { titulo: "Cursos", kinds: ["curso"] },
} as const;

/** O que já foi gerado/entregue (imagens, vídeos e cursos), reunido num lugar só. */
export default async function PlataformaEntregasPage({
  searchParams,
}: {
  searchParams: Promise<{ tipo?: string }>;
}) {
  const { tipo } = await searchParams;
  await requirePlatformPage();
  const config = TIPOS[tipo as keyof typeof TIPOS] ?? {
    titulo: "Imagens, vídeos e cursos gerados",
    kinds: ["imagens", "videos", "curso"],
  };
  const service = createSupabaseServiceClient();
  const { data: briefs } = await service
    .from("service_briefs")
    .select("id, kind, name, business, status, created_at")
    .in("kind", [...config.kinds])
    .order("created_at", { ascending: false })
    .limit(200);
  const ids = (briefs ?? []).map((b) => b.id);
  const [{ data: files }, { data: projects }] = ids.length
    ? await Promise.all([
        service.from("brief_files").select("id, brief_id, url, media_type, name").eq("kind", "entrega").in("brief_id", ids).order("created_at"),
        service.from("service_projects").select("legacy_brief_id, delivery_url, status").in("legacy_brief_id", ids),
      ])
    : [{ data: [] }, { data: [] }];

  const comEntrega = (briefs ?? []).filter(
    (b) =>
      (files ?? []).some((f) => f.brief_id === b.id) ||
      (projects ?? []).some((p) => p.legacy_brief_id === b.id && p.delivery_url),
  );

  return (
    <section className="py-10">
      <Container>
        <p className="text-xs font-semibold uppercase tracking-wide text-navy">Plataforma</p>
        <h1 className="mt-2 text-3xl font-semibold text-ink">{config.titulo}</h1>
        <p className="mt-2 text-sm text-ink-soft">
          Tudo que já foi gerado e entregue nesses pedidos, reunido aqui. Toque num pedido para abrir os detalhes.
        </p>
        {comEntrega.length === 0 ? (
          <p className="mt-8 rounded-2xl border border-line bg-surface p-5 text-sm text-ink-soft">
            Nada gerado ainda. Quando uma entrega for enviada num pedido, ela aparece aqui.
          </p>
        ) : (
          <ul className="mt-8 flex flex-col gap-4">
            {comEntrega.map((b) => {
              const midias = (files ?? []).filter((f) => f.brief_id === b.id);
              const project = (projects ?? []).find((p) => p.legacy_brief_id === b.id);
              return (
                <li key={b.id} className="rounded-2xl border border-line bg-surface p-5">
                  <Link href={`/plataforma/briefings/${b.id}`} className="font-semibold text-navy underline">
                    {b.business || b.name}
                  </Link>
                  <p className="mt-1 text-sm text-ink-soft">
                    {b.name} · {new Date(b.created_at).toLocaleDateString("pt-BR")}
                  </p>
                  {project?.delivery_url && (
                    <p className="mt-2 text-sm">
                      <a href={project.delivery_url} target="_blank" rel="noopener noreferrer" className="text-navy underline">
                        Abrir entrega
                      </a>
                    </p>
                  )}
                  {midias.length > 0 && (
                    <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {midias.map((f) => (
                        <li key={f.id}>
                          <a href={f.url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl border border-line">
                            {f.media_type === "video" ? (
                              <video src={f.url} className="aspect-video w-full object-cover" muted playsInline preload="metadata" />
                            ) : (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={f.url} alt={f.name ?? "Entrega"} className="aspect-video w-full object-cover" />
                            )}
                            <span className="block truncate px-2 py-1 text-xs text-ink-soft">{f.name ?? "Arquivo da entrega"}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Container>
    </section>
  );
}
