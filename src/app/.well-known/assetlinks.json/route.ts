import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { packageIdDoApp } from "@/lib/apps/apk";

/**
 * Digital Asset Links dos APKs/TWAs: o Android confere este arquivo para
 * abrir cada aplicativo em tela cheia, sem barra do navegador.
 *
 * Automático: cada APK gerado após aprovação grava a fingerprint da chave
 * em client_apps.apk_fingerprint (callback da geração) e entra aqui
 * sozinho — nenhuma loja precisa de configuração manual. A variável
 * ANDROID_ASSETLINKS_JSON continua aceita como complemento manual.
 */

interface EntradaAssetlinks {
  relation: string[];
  target: {
    namespace: string;
    package_name: string;
    sha256_cert_fingerprints: string[];
  };
}

async function entradasDosAppsGerados(): Promise<EntradaAssetlinks[]> {
  try {
    const service = createSupabaseServiceClient();
    const { data, error } = await service
      .from("client_apps")
      .select("slug, apk_fingerprint")
      .eq("apk_status", "pronto")
      .not("apk_fingerprint", "is", null);
    if (error || !data) return [];
    return data
      .filter((app) => typeof app.apk_fingerprint === "string" && app.apk_fingerprint)
      .map((app) => ({
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: packageIdDoApp(app.slug),
          sha256_cert_fingerprints: [app.apk_fingerprint as string],
        },
      }));
  } catch {
    // Sem banco/migration ainda: responde só o manual, sem quebrar o app.
    return [];
  }
}

export async function GET() {
  const entradas: EntradaAssetlinks[] = [];
  const raw = process.env.ANDROID_ASSETLINKS_JSON?.trim();
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) entradas.push(...parsed);
    } catch {
      // Variável inválida não derruba os aplicativos já gerados.
    }
  }
  entradas.push(...(await entradasDosAppsGerados()));
  return new Response(JSON.stringify(entradas), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=300",
    },
  });
}
