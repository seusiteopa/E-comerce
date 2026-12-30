import { createSupabaseServiceClient } from "@/lib/supabase/service";
import InstalarPwaLoja from "@/components/loja/InstalarPwaLoja";

/**
 * Botão público "Baixar aplicativo" na loja: instalação PWA direta pelo
 * navegador (principal, igual ao mototáxi), sempre visível para quem entra
 * na loja. O APK da loja, quando pronto, entra só como opção secundária.
 */
export default async function BaixarAppLoja({ slug, nome }: { slug: string; nome: string }) {
  let apkUrl: string | null = null;
  try {
    const service = createSupabaseServiceClient();
    const { data } = await service
      .from("client_apps")
      .select("apk_url")
      .eq("slug", slug)
      .eq("apk_status", "pronto")
      .not("apk_url", "is", null)
      .maybeSingle();
    apkUrl = data?.apk_url ?? null;
  } catch {
    apkUrl = null;
  }
  return <InstalarPwaLoja nome={nome} apkUrl={apkUrl} />;
}
