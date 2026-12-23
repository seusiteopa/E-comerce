import { createHash, randomBytes } from "node:crypto";

/** Convite de cliente (agência/admin cadastra, cliente cria a própria senha). */

export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function gerarTokenConvite(): string {
  return randomBytes(32).toString("base64url");
}

export function hashTokenConvite(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export const CONVITE_VALIDADE_DIAS = 14;

export function conviteExpirado(expiresAt: string, agora = new Date()): boolean {
  const t = new Date(expiresAt).getTime();
  return !Number.isFinite(t) || t <= agora.getTime();
}
