import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { rateLimit } from "@/lib/security/rate-limit";
import { recordPlatformEvent } from "@/lib/analytics/record";

/**
 * Eventos vindos do navegador (visita/clique, Etapa 4). Só visita e
 * clique são aceitos daqui — cadastro/login/briefing/compra/assinatura
 * são registrados no servidor, onde acontecem de verdade. A loja é
 * resolvida pelo slug do caminho (/lojas/<slug>) ou pelo domínio atual.
 */
const schema = z.object({
  event: z.enum(["visita", "clique"]),
  path: z.string().max(300),
  referrer: z.string().max(300).optional().default(""),
  sessionId: z.string().max(80).optional().default(""),
  utmSource: z.string().max(80).optional().default(""),
  utmMedium: z.string().max(80).optional().default(""),
  utmCampaign: z.string().max(80).optional().default(""),
  rotulo: z.string().max(80).optional().default(""),
});

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  if (!(await rateLimit("analytics-evento", 120, 60 * 60))) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }
  const d = parsed.data;

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));

  const service = createSupabaseServiceClient();
  let storeId: string | null = null;
  const slugMatch = d.path.match(/^\/lojas\/([a-z0-9-]+)/);
  if (slugMatch) {
    const { data: store } = await service.from("stores").select("id").eq("slug", slugMatch[1]).maybeSingle();
    storeId = store?.id ?? null;
  } else {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "";
    const { data: store } = await service.from("stores").select("id").eq("custom_domain", host).maybeSingle();
    storeId = store?.id ?? null;
  }

  await recordPlatformEvent({
    event: d.event,
    userId: user?.id ?? null,
    storeId,
    sessionId: d.sessionId || null,
    path: d.path,
    referrer: d.referrer || null,
    utmSource: d.utmSource || null,
    utmMedium: d.utmMedium || null,
    utmCampaign: d.utmCampaign || null,
    metadata: d.rotulo ? { rotulo: d.rotulo } : {},
  });
  return NextResponse.json({ ok: true });
}
