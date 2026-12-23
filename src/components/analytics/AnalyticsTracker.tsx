"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Mede visitas e cliques importantes (Etapa 4) para a aba de dados —
 * incluindo quem não compra. Também carrega o GA4 quando há ID de
 * medição configurado (da loja atual ou NEXT_PUBLIC_GA4_MEASUREMENT_ID).
 * Cliques: só em elementos com data-analytics-clique="rótulo".
 */
export default function AnalyticsTracker({ ga4MeasurementId }: { ga4MeasurementId?: string | null }) {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || pathname.startsWith("/plataforma") || pathname.startsWith("/admin")) return;
    let sessionId = "";
    try {
      sessionId = window.sessionStorage.getItem("vecorion-session") ?? "";
      if (!sessionId) {
        sessionId = crypto.randomUUID();
        window.sessionStorage.setItem("vecorion-session", sessionId);
      }
    } catch {
      sessionId = "";
    }
    const params = new URLSearchParams(window.location.search);
    const payload = {
      event: "visita",
      path: pathname,
      referrer: document.referrer.slice(0, 300),
      sessionId,
      utmSource: params.get("utm_source") ?? "",
      utmMedium: params.get("utm_medium") ?? "",
      utmCampaign: params.get("utm_campaign") ?? "",
    };
    fetch("/api/analytics/evento", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => undefined);
    const w = window as unknown as { gtag?: (...args: unknown[]) => void };
    w.gtag?.("event", "page_view", { page_path: pathname });
  }, [pathname]);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      const target = (event.target as HTMLElement).closest<HTMLElement>("[data-analytics-clique]");
      if (!target) return;
      const rotulo = target.dataset.analyticsClique ?? "";
      fetch("/api/analytics/evento", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "clique", path: window.location.pathname, rotulo }),
        keepalive: true,
      }).catch(() => undefined);
      const w = window as unknown as { gtag?: (...args: unknown[]) => void };
      w.gtag?.("event", "clique", { rotulo });
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  if (!ga4MeasurementId) return null;
  return (
    <>
      {/* GA4 da loja/site atual (propriedade na conta Vecorion). */}
      <script async src={`https://www.googletagmanager.com/gtag/js?id=${ga4MeasurementId}`} />
      <script
        dangerouslySetInnerHTML={{
          __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${ga4MeasurementId}');`,
        }}
      />
    </>
  );
}
