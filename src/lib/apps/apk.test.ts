import { describe, expect, it } from "vitest";
import { configBubblewrap, packageIdDoApp, pacoteApk } from "./apk";

describe("pacote APK", () => {
  it("gera packageId e URLs do app", () => {
    expect(packageIdDoApp("loja-vecorion-abc123")).toBe("com.vecorion.lojavecori" + "onabc123");
    const pacote = pacoteApk({ slug: "pama-kakis-x1", nome: "Pama Kakis", origem: "https://vecorion.netlify.app/" });
    expect(pacote.manifestUrl).toBe("https://vecorion.netlify.app/pwa/app/pama-kakis-x1/manifest.webmanifest");
    expect(pacote.startUrl).toBe("https://vecorion.netlify.app/app/pama-kakis-x1");
    const config = configBubblewrap(pacote);
    expect(config.packageId).toBe("com.vecorion.pamakakisx1");
    expect(config.host).toBe("vecorion.netlify.app");
  });
});

import { inputsWorkflowApk } from "./apk-github";

describe("geração automática via GitHub Actions", () => {
  it("monta os inputs do workflow para qualquer loja", () => {
    const pacote = pacoteApk({
      slug: "loja-vecorion",
      nome: "Loja Vecorion",
      origem: "https://vecorion.netlify.app",
      targetPath: "/lojas/vecorion",
    });
    const inputs = inputsWorkflowApk({
      appId: "00000000-0000-4000-8000-000000000001",
      pacote,
      origem: "https://vecorion.netlify.app/",
    });
    expect(inputs.package_id).toBe("com.vecorion.lojavecori" + "on");
    expect(inputs.manifest_url).toBe("https://vecorion.netlify.app/pwa/loja/vecorion/manifest.webmanifest");
    expect(inputs.start_url).toBe("https://vecorion.netlify.app/lojas/vecorion");
    expect(inputs.icon_url).toBe("https://vecorion.netlify.app/icons/icon-512x512.png");
    expect(inputs.callback_url).toBe("https://vecorion.netlify.app/api/apk/callback");
  });
});
