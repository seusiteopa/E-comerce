import crypto from "node:crypto";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

/**
 * Callback da geração automática de APK (GitHub Actions -> Vecorion):
 * quando o workflow termina de compilar e publicar o APK em Release, ele
 * chama esta rota com o link pronto e a fingerprint da chave. O sistema
 * marca o aplicativo como pronto sozinho e o download aparece no painel
 * e no card do cliente — sem o Fabricio colar link nem gerar código.
 *
 * Autenticação: segredo compartilhado APK_CALLBACK_SECRET (mesmo valor no
 * Netlify e nos Secrets do GitHub), comparado em tempo constante.
 */

function segredoConfere(recebido: string | null): boolean {
  const esperado = process.env.APK_CALLBACK_SECRET?.trim();
  if (!esperado || !recebido) return false;
  const a = Buffer.from(esperado);
  const b = Buffer.from(recebido);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  if (!segredoConfere(request.headers.get("x-apk-secret"))) {
    return Response.json({ erro: "não autorizado" }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as {
    appId?: string;
    apkUrl?: string;
    packageId?: string;
    fingerprint?: string;
  } | null;
  const appId = body?.appId ?? "";
  const apkUrl = body?.apkUrl ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(appId) || !/^https:\/\//.test(apkUrl) || apkUrl.length > 600) {
    return Response.json({ erro: "dados inválidos" }, { status: 400 });
  }

  const service = createSupabaseServiceClient();
  const { error } = await service
    .from("client_apps")
    .update({
      apk_status: "pronto",
      apk_url: apkUrl,
      admin_note: "APK gerado automaticamente após aprovação (GitHub Actions).",
      updated_at: new Date().toISOString(),
    })
    .eq("id", appId);
  if (error) {
    return Response.json({ erro: "aplicativo não atualizado" }, { status: 500 });
  }

  // Fingerprint para o assetlinks (tela cheia sem barra do navegador).
  // Coluna da migration 046; se ainda não aplicada, o APK já ficou pronto
  // do mesmo jeito e só a verificação de tela cheia aguarda a migration.
  const fingerprint = (body?.fingerprint ?? "").trim().toUpperCase();
  if (/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(fingerprint)) {
    await service.from("client_apps").update({ apk_fingerprint: fingerprint }).eq("id", appId);
  }

  return Response.json({ ok: true });
}
