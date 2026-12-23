"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requirePlatformAdmin } from "@/lib/platform";
import { getActivePartner } from "@/lib/partners/access";
import { ActionResult, actionSuccess, actionError } from "@/lib/action-result";
import { getRequestOrigin } from "@/lib/store/current";
import { rateLimit, TOO_MANY_MESSAGE } from "@/lib/security/rate-limit";
import { sendTransactionalEmail } from "@/lib/integrations/email";
import { logger } from "@/lib/logger";
import {
  CONVITE_VALIDADE_DIAS,
  conviteExpirado,
  gerarTokenConvite,
  hashTokenConvite,
  normalizarEmail,
} from "@/lib/partners/convite";

/**
 * Convite de cliente cadastrado pela agência/admin (modelo do Fabricio):
 * a agência cadastra o site/loja com o e-mail do cliente e manda o convite;
 * o cliente cria a PRÓPRIA senha pelo link (agência nunca cria senha por
 * ele). Ao aceitar, pedidos/sites lançados com aquele e-mail e sem conta
 * (service_briefs.user_id nulo) são vinculados à conta dele, e a agência
 * entra na carteira como "aguardando autorização" — o acesso dela só é
 * liberado quando o cliente permite no perfil (Conta → Agência).
 */

const criarSchema = z.object({
  email: z.string().trim().email("Informe um e-mail válido."),
  name: z.string().trim().max(120).optional().default(""),
});

export async function criarConviteClienteAction(
  input: unknown,
): Promise<ActionResult<{ link: string; emailEnviado: boolean }>> {
  const parsed = criarSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0]?.message ?? "Confira os dados.");

  // Quem convida: admin da plataforma ou agência ativa (convite dela mesma).
  let partnerId: string | null = null;
  let createdBy: string | null = null;
  const partner = await getActivePartner().catch(() => null);
  if (partner) {
    partnerId = partner.id;
    createdBy = partner.owner_user_id;
  } else {
    try {
      const admin = await requirePlatformAdmin();
      createdBy = admin.id;
    } catch {
      return actionError("Acesso restrito à plataforma ou a agências ativas.");
    }
  }

  const email = normalizarEmail(parsed.data.email);
  const name = parsed.data.name.trim() || null;
  const token = gerarTokenConvite();
  const service = createSupabaseServiceClient();
  const { error } = await service.from("client_invites").insert({
    email,
    name,
    partner_id: partnerId,
    token_hash: hashTokenConvite(token),
    expires_at: new Date(Date.now() + CONVITE_VALIDADE_DIAS * 86400000).toISOString(),
    created_by: createdBy,
  });
  if (error) {
    logger.warn("Falha ao criar convite de cliente", { error: error.message });
    return actionError(
      "Não foi possível criar o convite agora. Se a migration 044 ainda não foi aplicada no Supabase, aplique e tente de novo.",
    );
  }

  const origin = await getRequestOrigin().catch(() => "");
  const link = `${origin}/convite/${token}`;
  let emailEnviado = false;
  try {
    await sendTransactionalEmail({
      event: "convite_cliente",
      to: { email, name: name ?? email },
      data: { customerName: name ?? "cliente", link, validadeDias: CONVITE_VALIDADE_DIAS },
    });
    emailEnviado = true;
  } catch {
    // Sem Brevo configurado o link volta para quem convidou enviar por fora
    // (WhatsApp etc.) — o convite continua válido.
    emailEnviado = false;
  }
  return actionSuccess({ link, emailEnviado });
}

const aceitarSchema = z.object({
  token: z.string().min(20).max(200),
  name: z.string().trim().min(2, "Informe seu nome.").max(120),
  password: z.string().min(8, "A senha precisa ter ao menos 8 caracteres.").max(72),
  termsAccepted: z.literal(true, { message: "Aceite os Termos de Uso e a Política de Privacidade." }),
});

export async function aceitarConviteAction(
  input: unknown,
): Promise<ActionResult<{ email: string; vinculados: number }>> {
  const parsed = aceitarSchema.safeParse(input);
  if (!parsed.success) return actionError(parsed.error.issues[0]?.message ?? "Confira os dados.");
  if (!(await rateLimit("convite", 10, 60 * 60))) return actionError(TOO_MANY_MESSAGE);

  const service = createSupabaseServiceClient();
  const { data: convite, error } = await service
    .from("client_invites")
    .select("id, email, partner_id, expires_at, used_at")
    .eq("token_hash", hashTokenConvite(parsed.data.token))
    .maybeSingle();
  if (error || !convite) return actionError("Convite não encontrado. Peça um novo convite.");
  if (convite.used_at) return actionError("Este convite já foi usado. Entre com seu e-mail e senha.");
  if (conviteExpirado(convite.expires_at)) return actionError("Este convite expirou. Peça um novo convite.");

  const email = normalizarEmail(convite.email);

  // Se já está logado com o mesmo e-mail, só vincula (não cria conta nova).
  const supabase = await createSupabaseServerClient();
  const {
    data: { user: logado },
  } = await supabase.auth.getUser();

  let userId: string;
  if (logado && normalizarEmail(logado.email ?? "") === email) {
    userId = logado.id;
  } else {
    const { data, error: createError } = await service.auth.admin.createUser({
      email,
      password: parsed.data.password,
      email_confirm: true,
      user_metadata: {
        full_name: parsed.data.name,
        terms_accepted_at: new Date().toISOString(),
        terms_version: "2026-12-23",
      },
    });
    if (createError || !data.user) {
      const jaExiste = /already|exists|registered/i.test(createError?.message ?? "");
      return actionError(
        jaExiste
          ? "Já existe uma conta com este e-mail. Entre com sua senha e abra o convite de novo para vincular seus pedidos."
          : "Não foi possível criar sua conta agora. Tente novamente.",
      );
    }
    userId = data.user.id;
  }

  // Vincula pedidos/sites cadastrados com este e-mail e ainda sem conta.
  const { data: vinculados } = await service
    .from("service_briefs")
    .update({ user_id: userId })
    .is("user_id", null)
    .ilike("email", email)
    .select("id");

  // Agência do convite entra na carteira aguardando a permissão do cliente.
  if (convite.partner_id) {
    await service
      .from("partner_clients")
      .upsert(
        { partner_id: convite.partner_id, client_user_id: userId, status: "aguardando_autorizacao" },
        { onConflict: "client_user_id", ignoreDuplicates: true },
      )
      .then(
        () => undefined,
        () => undefined,
      );
  }

  await service.from("client_invites").update({ used_at: new Date().toISOString() }).eq("id", convite.id);
  revalidatePath("/conta/agencia");
  revalidatePath("/parceiro");
  return actionSuccess({ email, vinculados: vinculados?.length ?? 0 });
}
