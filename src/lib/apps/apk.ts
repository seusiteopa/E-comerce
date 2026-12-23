/**
 * Geração do APK (TWA) de cada aplicativo.
 *
 * Fluxo: cliente solicita -> Fabricio aprova no painel ("Aprovar e gerar")
 * -> o sistema pede a geração ao serviço configurado em APK_BUILDER_URL
 * (webhook que recebe este pacote e devolve { apkUrl }) e marca pronto
 * sozinho. Sem serviço configurado, o estado fica honesto em "em geração"
 * e o painel oferece a configuração pronta (Bubblewrap/PWABuilder) para
 * gerar o arquivo sem escrever código — nunca fingir APK pronto.
 */

export function packageIdDoApp(slug: string): string {
  const limpo = slug.toLowerCase().replace(/[^a-z0-9]+/g, "").replace(/^[0-9]+/, "");
  return `com.vecorion.${limpo || "app"}`;
}

export interface PacoteApk {
  packageId: string;
  appName: string;
  manifestUrl: string;
  startUrl: string;
  scope: string;
  iconUrl: string | null;
  themeColor: string;
  backgroundColor: string;
}

export function pacoteApk(params: {
  slug: string;
  nome: string;
  origem: string;
  iconUrl?: string | null;
}): PacoteApk {
  const origem = params.origem.replace(/\/$/, "");
  return {
    packageId: packageIdDoApp(params.slug),
    appName: params.nome,
    manifestUrl: `${origem}/pwa/app/${params.slug}/manifest.webmanifest`,
    startUrl: `${origem}/app/${params.slug}`,
    scope: `${origem}/app/${params.slug}`,
    iconUrl: params.iconUrl ?? null,
    themeColor: "#173F82",
    backgroundColor: "#0A0E17",
  };
}

/** Configuração pronta para Bubblewrap (twa-manifest) a partir do pacote. */
export function configBubblewrap(pacote: PacoteApk): Record<string, unknown> {
  const host = new URL(pacote.startUrl).host;
  return {
    packageId: pacote.packageId,
    host,
    name: pacote.appName,
    launcherName: pacote.appName.slice(0, 12),
    display: "standalone",
    themeColor: pacote.themeColor,
    navigationColor: pacote.themeColor,
    backgroundColor: pacote.backgroundColor,
    enableNotifications: true,
    startUrl: new URL(pacote.startUrl).pathname,
    iconUrl: pacote.iconUrl,
    maskableIconUrl: pacote.iconUrl,
    splashScreenFadeOutDuration: 300,
    signingKey: { path: "./android.keystore", alias: "vecorion" },
    appVersionName: "1.0.0",
    appVersionCode: 1,
    webManifestUrl: pacote.manifestUrl,
    fallbackType: "customtabs",
    features: {},
    alphaDependencies: { enabled: false },
    enableSiteSettingsShortcut: true,
    isChromeOSOnly: false,
    isMetaQuest: false,
    fullScopeUrl: pacote.scope,
    minSdkVersion: 19,
    orientation: "portrait",
    fingerprints: [],
    additionalTrustedOrigins: [],
    retainedBundles: [],
    protocolHandlers: [],
    fileHandlers: [],
    launchHandlerClientMode: "",
  };
}
