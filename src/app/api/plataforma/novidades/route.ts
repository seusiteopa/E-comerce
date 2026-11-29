import { NextResponse } from "next/server";
import { requirePlatformAdmin } from "@/lib/platform";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { BRIEF_LABEL, type BriefKind } from "@/lib/briefing/schema";

/** O que chegou de novo para o dono da plataforma: pedidos de serviço e lojas criadas. Só o dono acessa. */
export async function GET() {
  try {
    await requirePlatformAdmin();
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const service = createSupabaseServiceClient();
  const [brief, store, novos] = await Promise.all([
    service.from("service_briefs").select("id, kind, name, created_at").order("created_at", { ascending: false }).limit(1).maybeSingle(),
    service.from("stores").select("slug, name, created_at").eq("is_platform_owned", false).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    service.from("service_briefs").select("id", { count: "exact", head: true }).eq("status", "novo"),
  ]);
  return NextResponse.json(
    {
      novos: novos.count ?? 0,
      brief: brief.data ? { id: brief.data.id, at: brief.data.created_at, text: `${BRIEF_LABEL[brief.data.kind as BriefKind] ?? "Pedido"} de ${brief.data.name}` } : null,
      store: store.data ? { slug: store.data.slug, at: store.data.created_at, text: `Loja nova: ${store.data.name}` } : null,
    },
    { headers: { "cache-control": "no-store" } }
  );
}
