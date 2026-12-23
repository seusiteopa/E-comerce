/**
 * Digital Asset Links do APK/TWA (Etapa 5): quando a Vecorion gerar o APK
 * de um aplicativo (PWABuilder/Bubblewrap), o Android confere este arquivo
 * para abrir o app em tela cheia sem barra do navegador.
 *
 * O conteúdo (package + fingerprint da chave de assinatura) fica na
 * variável de ambiente ANDROID_ASSETLINKS_JSON, nunca no código. Sem a
 * variável, responde lista vazia — nenhum APK é fingido.
 */
export function GET() {
  const raw = process.env.ANDROID_ASSETLINKS_JSON?.trim();
  let body = "[]";
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) body = JSON.stringify(parsed);
    } catch {
      body = "[]";
    }
  }
  return new Response(body, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=3600",
    },
  });
}
