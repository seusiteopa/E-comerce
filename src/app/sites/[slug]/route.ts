import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { SITE_SLUG_RE } from "@/lib/sites/entrega";
import { reescreverRelativosSite } from "@/lib/sites/arquivos";
import { injetarAppDoSite } from "@/lib/apps/aplicativos";

/** Publica o site entregue ao cliente, no endereço /sites/nome-do-site. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!SITE_SLUG_RE.test(slug)) return new Response("Não encontrado", { status: 404 });
  const service = createSupabaseServiceClient();
  let html: string | null = null;
  const { data } = await service.from("site_deliveries").select("html").eq("slug", slug).maybeSingle();
  html = data?.html ?? null;
  if (!html) {
    // Sites de pedidos de serviço só ficam no ar depois que a plataforma libera a entrega.
    const { data: brief } = await service
      .from("service_briefs")
      .select("delivery_html")
      .eq("site_slug", slug)
      .not("released_at", "is", null)
      .maybeSingle();
    html = brief?.delivery_html ?? null;
  }
  if (!html) return new Response("Não encontrado", { status: 404 });
  // Assets relativos (assets/foto.jpg) precisam do slug: sem isso o
  // navegador pede /sites/assets/... e imagem/vídeo quebram.
  html = reescreverRelativosSite(html, `/sites/${slug}/`);
  // Site transformado em aplicativo (assinatura ativa): o próprio site ganha
  // o manifest instalável com ícone/nome dele. Sem app, nada muda.
  let appInfo: { nome: string | null; appSlug: string | null; apkUrl: string | null } = {
    nome: null,
    appSlug: null,
    apkUrl: null,
  };
  try {
    const { data: app } = await service
      .from("client_apps")
      .select("slug, name, subscription_id, apk_status, apk_url")
      .eq("target_path", `/sites/${slug}`)
      .maybeSingle();
    if (app?.subscription_id) {
      const { data: sub } = await service
        .from("service_subscriptions")
        .select("status, next_charge_at")
        .eq("id", app.subscription_id)
        .maybeSingle();
      const hoje = new Date().toISOString().slice(0, 10);
      const ativo =
        sub && ["primeiro_mes", "ativa"].includes(sub.status) &&
        (!sub.next_charge_at || sub.next_charge_at >= hoje);
      if (ativo) {
        // Botão "Baixar aplicativo" do site leva à página do app assinado
        // (instala PWA direto lá); APK pronto só como opção secundária.
        appInfo = {
          nome: app.name ?? null,
          appSlug: app.slug,
          apkUrl: app.apk_status === "pronto" ? app.apk_url : null,
        };
      }
      if (ativo && !/rel=["']manifest["']/i.test(html)) {
        const tag = `<link rel="manifest" href="/pwa/app/${app.slug}/manifest.webmanifest"><meta name="theme-color" content="#173F82">`;
        html = /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${tag}</head>`) : tag + html;
      }
    }
  } catch {
    // migration 041 pendente: site segue igual
  }
  // Manifest próprio + trava anti-captura: site abre no navegador ou no
  // aplicativo dele, nunca dentro do app do sistema (regra das lojas).
  html = injetarAppDoSite(html, slug, appInfo);
  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=300",
      "x-content-type-options": "nosniff",
    },
  });
}
