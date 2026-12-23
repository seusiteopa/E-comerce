import { createSupabaseServiceClient } from "@/lib/supabase/service";

/**
 * Botão público "Baixar o aplicativo" na loja: aparece sozinho quando o
 * APK daquela loja ficou pronto (aprovado e gerado). Quem entra na loja
 * baixa e instala o aplicativo dela direto pelo navegador.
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
  if (!apkUrl) return null;
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-4">
      <a
        href={apkUrl}
        className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-navy px-5 py-3 text-center text-base font-bold text-white shadow-lg"
      >
        📱 Baixar o aplicativo da {nome}
      </a>
      <p className="mt-1 text-center text-xs text-ink-soft">
        Instale no celular e compre direto pelo aplicativo, em tela cheia.
      </p>
    </div>
  );
}
