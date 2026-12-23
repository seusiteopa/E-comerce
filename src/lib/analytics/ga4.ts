import "server-only";
import { createSign } from "node:crypto";
import { logger } from "@/lib/logger";
import { ga4PropertyValido } from "@/lib/analytics/eventos";

/**
 * GA4 (Etapa 4): uma propriedade por loja/site na conta da Vecorion.
 * O ID da propriedade é configurável por loja/site no painel; a
 * credencial (conta de serviço) fica só em variável de ambiente:
 * GA4_SERVICE_ACCOUNT_EMAIL + GA4_PRIVATE_KEY (ou GA4_SERVICE_ACCOUNT_JSON).
 * Sem propriedade/credencial, o estado é "aguardando configuração" e
 * nenhum número é inventado — a aba mostra os eventos próprios.
 */

export interface Ga4Resumo {
  estado: "aguardando_configuracao" | "ok" | "erro";
  detalhe: string;
  usuarios?: number;
  sessoes?: number;
  conversoes?: number;
}

function credencial(): { email: string; key: string } | null {
  const json = process.env.GA4_SERVICE_ACCOUNT_JSON?.trim();
  if (json) {
    try {
      const parsed = JSON.parse(json) as { client_email?: string; private_key?: string };
      if (parsed.client_email && parsed.private_key) return { email: parsed.client_email, key: parsed.private_key };
    } catch {
      logger.warn("GA4_SERVICE_ACCOUNT_JSON inválido");
    }
  }
  const email = process.env.GA4_SERVICE_ACCOUNT_EMAIL?.trim();
  const key = process.env.GA4_PRIVATE_KEY?.replace(/\\n/g, "\n").trim();
  return email && key ? { email, key } : null;
}

export function ga4CredencialConfigurada(): boolean {
  return credencial() !== null;
}

function base64url(value: string | Buffer): string {
  return Buffer.from(value).toString("base64url");
}

async function accessToken(cred: { email: string; key: string }): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64url(JSON.stringify({
    iss: cred.email,
    scope: "https://www.googleapis.com/auth/analytics.readonly",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  }));
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claim}`);
  const jwt = `${header}.${claim}.${signer.sign(cred.key).toString("base64url")}`;
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }),
  });
  if (!response.ok) throw new Error(`token GA4: HTTP ${response.status}`);
  const data = (await response.json()) as { access_token?: string };
  if (!data.access_token) throw new Error("token GA4 vazio");
  return data.access_token;
}

/** Resumo dos últimos 28 dias da propriedade, ou estado honesto sem número. */
export async function ga4Resumo(propertyId: string | null | undefined): Promise<Ga4Resumo> {
  if (!ga4PropertyValido(propertyId)) {
    return { estado: "aguardando_configuracao", detalhe: "ID da propriedade GA4 ainda não configurado para esta loja/site." };
  }
  const cred = credencial();
  if (!cred) {
    return { estado: "aguardando_configuracao", detalhe: "Credencial do GA4 (conta de serviço) ainda não configurada no servidor." };
  }
  try {
    const token = await accessToken(cred);
    const response = await fetch(
      `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId!.trim()}:runReport`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          dateRanges: [{ startDate: "28daysAgo", endDate: "today" }],
          metrics: [{ name: "totalUsers" }, { name: "sessions" }, { name: "conversions" }],
        }),
        signal: AbortSignal.timeout(8000),
      }
    );
    if (!response.ok) throw new Error(`GA4 Data API: HTTP ${response.status}`);
    const data = (await response.json()) as { rows?: { metricValues?: { value?: string }[] }[] };
    const values = data.rows?.[0]?.metricValues ?? [];
    return {
      estado: "ok",
      detalhe: "Últimos 28 dias (Google Analytics).",
      usuarios: Number(values[0]?.value ?? 0),
      sessoes: Number(values[1]?.value ?? 0),
      conversoes: Number(values[2]?.value ?? 0),
    };
  } catch (error) {
    logger.warn("Falha ao ler GA4", { error: error instanceof Error ? error.message : String(error) });
    return { estado: "erro", detalhe: "Não foi possível ler o GA4 agora. Confira a propriedade e o acesso da conta de serviço." };
  }
}
