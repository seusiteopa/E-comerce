/**
 * Geração automática e gratuita do APK via GitHub Actions no próprio
 * repositório da Vecorion (workflow .github/workflows/gerar-apk.yml):
 * Fabricio aprova no painel -> o sistema dispara o workflow -> o GitHub
 * compila o APK (Bubblewrap), publica em Release e avisa o sistema pelo
 * callback /api/apk/callback, que marca pronto e libera o download no
 * card do cliente. Nenhum código manual por loja: toda loja/site/curso
 * já nasce pré-programado para ter o próprio aplicativo.
 *
 * Configuração única (passo do Fabricio, uma vez só):
 * - Netlify: GITHUB_APK_TOKEN (token fino do GitHub, só neste repositório,
 *   permissão Actions: leitura e escrita) e APK_CALLBACK_SECRET (um texto
 *   secreto qualquer).
 * - GitHub (Settings -> Secrets -> Actions): APK_CALLBACK_SECRET com o
 *   mesmo valor do Netlify.
 */

import type { PacoteApk } from "./apk";

export const APK_REPO = "seusiteopa/E-comerce";
export const APK_WORKFLOW = "gerar-apk.yml";

export interface InputsWorkflowApk {
  app_id: string;
  package_id: string;
  app_name: string;
  manifest_url: string;
  start_url: string;
  icon_url: string;
  callback_url: string;
}

export function inputsWorkflowApk(params: {
  appId: string;
  pacote: PacoteApk;
  origem: string;
}): InputsWorkflowApk {
  const origem = params.origem.replace(/\/$/, "");
  return {
    app_id: params.appId,
    package_id: params.pacote.packageId,
    app_name: params.pacote.appName,
    manifest_url: params.pacote.manifestUrl,
    start_url: params.pacote.startUrl,
    // Sem ícone próprio, usa o ícone padrão da Vecorion (512x512).
    icon_url: params.pacote.iconUrl ?? `${origem}/icons/icon-512x512.png`,
    callback_url: `${origem}/api/apk/callback`,
  };
}

export async function dispararGeracaoApkGithub(params: {
  appId: string;
  pacote: PacoteApk;
  origem: string;
}): Promise<{ ok: boolean; mensagem: string }> {
  const token = process.env.GITHUB_APK_TOKEN?.trim();
  if (!token) {
    return { ok: false, mensagem: "GITHUB_APK_TOKEN não configurado no Netlify." };
  }
  try {
    const res = await fetch(
      `https://api.github.com/repos/${APK_REPO}/actions/workflows/${APK_WORKFLOW}/dispatches`,
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          accept: "application/vnd.github+json",
          "content-type": "application/json",
          "x-github-api-version": "2022-11-28",
        },
        body: JSON.stringify({
          ref: "main",
          inputs: inputsWorkflowApk(params),
        }),
        signal: AbortSignal.timeout(30_000),
      }
    );
    if (res.status === 204) {
      return {
        ok: true,
        mensagem:
          "Aprovado! O aplicativo está sendo gerado automaticamente; em alguns minutos o link de download aparece aqui e no card do cliente.",
      };
    }
    return {
      ok: false,
      mensagem: `O GitHub recusou disparar a geração (HTTP ${res.status}). Confira o GITHUB_APK_TOKEN (permissão Actions neste repositório).`,
    };
  } catch {
    return { ok: false, mensagem: "Não foi possível falar com o GitHub agora para gerar o aplicativo." };
  }
}
