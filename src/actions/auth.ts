"use server";

import { z } from "zod";
import { EMAIL_NOT_CONFIRMED_MSG } from "@/lib/auth-messages";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentStore } from "@/lib/store/current";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { signUpSchema, loginSchema } from "@/lib/validation/schemas";
import { ActionResult, actionSuccess, actionError } from "@/lib/action-result";
import { logger } from "@/lib/logger";
import { safeInternalPath } from "@/lib/auth/redirect";
import { getRequestOrigin } from "@/lib/store/current";
import { ensureStoreCustomer, grantPlatformAccess } from "@/lib/store/customer";

/**
 * Cadastro e login só são exigidos no momento do checkout (decisão da
 * Etapa 1) — estas actions são chamadas a partir do IdentificationStep
 * do checkout ou das páginas /login e /cadastro.
 */
export async function signUpAction(formData: FormData): Promise<ActionResult> {
  // Aceite dos termos é obrigatório no cadastro.
  if (formData.get("termsAccepted") !== "on") {
    return actionError("Para criar a conta, aceite os Termos de Uso e a Política de Privacidade.");
  }
  const parsed = signUpSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return actionError("Verifique os campos destacados.", flattenZodErrors(parsed.error));
  }

  const supabase = await createSupabaseServerClient();
  // Contexto do cadastro: "loja" cria só o cadastro de comprador daquela
  // loja; "sistema" (padrão) é a conta da Vecorion. Comprar não vira sistema.
  const contexto = formData.get("contexto") === "loja" ? "loja" : "sistema";
  const returnTo = safeInternalPath(String(formData.get("redirecionar") ?? ""), "/conta");
  const origin = await getRequestOrigin().catch(() => null);
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
        terms_accepted_at: new Date().toISOString(),
        terms_version: "2026-12-23",
        contexto,
      },
      // Confirmação por e-mail volta para a página de origem, sem perder o contexto.
      emailRedirectTo: origin ? `${origin}/auth/callback?next=${encodeURIComponent(returnTo)}` : undefined,
    },
  });

  // Registra o aceite no perfil quando já há sessão (sem confirmação pendente).
  if (!error && data.user) {
    const service = createSupabaseServiceClient();
    await service
      .from("profiles")
      .update({ terms_accepted_at: new Date().toISOString() })
      .eq("id", data.user.id)
      .then(
        () => undefined,
        () => undefined // coluna da migration 037; o aceite já fica nos metadados do usuário
      );
    // Só vincula com sessão de verdade: cadastro com e-mail já existente
    // não pode criar vínculo em nome de outra pessoa. Sem sessão
    // (confirmação pendente), o vínculo nasce no primeiro login/callback.
    if (contexto === "loja" && data.session) {
      // Cadastro de comprador só desta loja; nenhum papel de sistema.
      const store = await getCurrentStore().catch(() => null);
      if (store) {
        await ensureStoreCustomer({
          storeId: store.id,
          profileId: data.user.id,
          fullName: parsed.data.fullName,
        });
      }
    } else if (contexto === "sistema" && data.session) {
      await grantPlatformAccess(data.user.id);
    }
  }

  if (error) {
    logger.warn("Falha no cadastro de cliente", { reason: error.message });
    return actionError("Não foi possível criar sua conta. Verifique os dados e tente novamente.");
  }

  const { recordPlatformEvent } = await import("@/lib/analytics/record");
  await recordPlatformEvent({ event: "cadastro", userId: data.user?.id ?? null, path: "/cadastro" });
  return actionSuccess(undefined);
}

export async function loginAction(
  formData: FormData
): Promise<ActionResult<{ isAdmin: boolean; contexto: "loja" | "sistema"; storeSlug: string }>> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return actionError("Verifique os campos destacados.", flattenZodErrors(parsed.error));
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    // Conta criada que ainda não confirmou o e-mail: o Supabase bloqueia o login até a confirmação.
    if (error.code === "email_not_confirmed" || /not confirmed/i.test(error.message)) {
      return actionError(EMAIL_NOT_CONFIRMED_MSG);
    }
    return actionError("E-mail ou senha incorretos.");
  }

  // Login único para todo mundo — quem administra ESTA loja (membro) ou é dono
  // da plataforma vai direto pro painel /admin; clientes vão pra área normal.
  const store = await getCurrentStore();
  const [{ data: member }, { data: platformAdmin }] = await Promise.all([
    supabase.from("store_members").select("role").eq("store_id", store.id).eq("user_id", data.user.id).maybeSingle(),
    supabase.from("platform_admins").select("user_id").eq("user_id", data.user.id).maybeSingle(),
  ]);

  // Login pela loja garante o cadastro de comprador daquela loja (e só
  // dela); login pelo sistema não cria cadastro de comprador em loja nenhuma.
  const contexto = formData.get("contexto") === "loja" ? "loja" : "sistema";
  if (contexto === "loja") {
    await ensureStoreCustomer({ storeId: store.id, profileId: data.user.id });
  }

  const { recordPlatformEvent } = await import("@/lib/analytics/record");
  await recordPlatformEvent({ event: "login", userId: data.user.id, storeId: store.id, path: "/login" });
  return actionSuccess({ isAdmin: Boolean(member || platformAdmin), contexto, storeSlug: store.slug });
}

export async function logoutAction() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/");
}

/**
 * Exclusão de conta a pedido do titular (LGPD) — não conformidade
 * identificada na auditoria da Etapa 13 (Etapa 2 já previa este
 * requisito, nunca implementado). Remove o usuário da autenticação
 * (auth.users) via cliente de serviço — o registro em `profiles` e
 * dados dependentes (addresses, favorites) são removidos em cascata
 * pelas foreign keys `on delete cascade` definidas na migration 001/003.
 *
 * Pedidos já realizados (`orders`) NÃO são excluídos — mantidos por
 * obrigação contábil/fiscal, mesmo sem CNPJ/nota fiscal ativa nesta
 * fase; a referência a `profile_id` fica órfã (coluna sem cascade em
 * `orders`), preservando o histórico comercial.
 */
export async function deleteAccountAction(): Promise<ActionResult> {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return actionError("Sessão não encontrada.");
  }

  const serviceClient = createSupabaseServiceClient();
  const { error } = await serviceClient.auth.admin.deleteUser(user.id);

  if (error) {
    logger.error("Erro ao excluir conta", { userId: user.id, error: error.message });
    return actionError("Não foi possível excluir sua conta agora. Tente novamente ou fale com o suporte.");
  }

  await supabase.auth.signOut();
  logger.info("Conta excluída a pedido do titular (LGPD)", { userId: user.id });
  redirect("/");
}

function flattenZodErrors(error: { flatten: () => { fieldErrors: Record<string, string[] | undefined> } }) {
  const flat = error.flatten().fieldErrors;
  const result: Record<string, string> = {};
  for (const key in flat) {
    const messages = flat[key];
    if (messages && messages[0]) result[key] = messages[0];
  }
  return result;
}

export async function resendConfirmationAction(email: string): Promise<ActionResult<undefined>> {
  const parsedEmail = z.string().trim().email().safeParse(email);
  if (!parsedEmail.success) return actionError("Informe um e-mail válido.");

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resend({ type: "signup", email: parsedEmail.data });

  if (error) {
    logger.warn("Falha ao reenviar confirmação", { reason: error.message });
    return actionError("Não foi possível reenviar agora. Aguarde alguns minutos e tente novamente.");
  }
  return actionSuccess(undefined);
}
