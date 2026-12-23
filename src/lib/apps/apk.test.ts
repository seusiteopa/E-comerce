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
