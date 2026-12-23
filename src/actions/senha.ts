"use server";

import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getRequestOrigin } from "@/lib/store/current";
import { rateLimit, TOO_MANY_MESSAGE } from "@/lib/security/rate-limit";
import { ActionResult, actionSuccess, actionError } from "@/lib/action-result";
import { logger } from "@/lib/logger";

const emailSchema = z.string().trim().email("E-mail inválido.");
const passwordSchema = z.string().min(8, "A senha precisa ter ao menos 8 caracteres.").max(72, "A senha é longa demais.");

/**
 * Envia o e-mail para criar uma nova senha. A resposta é sempre a mesma, exista ou não uma conta com aquele
 * e-mail, para não revelar quem é cliente.
 */
export async function requestPasswordResetAction(email: string): Promise<ActionResult> {
  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) return actionError(parsed.error.issues[0]?.message ?? "E-mail inválido.");
  if (!(await rateLimit("senha", 5, 60 * 60))) return actionError(TOO_MANY_MESSAGE);

  const supabase = await createSupabaseServerClient();
  const origin = await getRequestOrigin();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${origin}/auth/callback?next=/redefinir-senha`,
  });
  if (error) logger.warn("Falha ao enviar e-mail de redefinição de senha", { error: error.message });
  return actionSuccess(undefined);
}

/** Grava a nova senha. Só funciona com a sessão aberta pelo link do e-mail. */
export async function updatePasswordAction(password: string): Promise<ActionResult> {
  const parsed = passwordSchema.safeParse(password);
  if (!parsed.success) return actionError(parsed.error.issues[0]?.message ?? "Senha inválida.");
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return actionError("O link expirou. Peça um novo e-mail de redefinição.");
  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) {
    logger.warn("Falha ao atualizar a senha", { error: error.message });
    return actionError("Não foi possível salvar a nova senha. Peça um novo link e tente de novo.");
  }
  return actionSuccess(undefined);
}
