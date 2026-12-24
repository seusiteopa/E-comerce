import { redirect } from "next/navigation";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { isStoreAuthorized } from "@/lib/billing/authorization";
import { isBlockedByOverdue } from "@/lib/billing/invoices";
import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ProfileRow } from "@/types/database";
import { getCurrentStore, type CurrentStore } from "@/lib/store/current";

export class UnauthorizedError extends Error {
  constructor(message = "Sessão não encontrada. Faça login para continuar.") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends Error {
  constructor(message = "Você não tem permissão para executar esta ação.") {
    super(message);
    this.name = "ForbiddenError";
  }
}

/**
 * Retorna o perfil do usuário autenticado na sessão atual, ou lança
 * UnauthorizedError. Usado por toda Server Action que exige login
 * (Etapa 7, Seção 9 — autorização em duas camadas: aqui é a camada de
 * aplicação; o RLS das migrations é a segunda camada, no banco).
 */
export async function requireAuthenticatedProfile(): Promise<ProfileRow> {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    throw new UnauthorizedError();
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (error || !profile) {
    throw new UnauthorizedError("Perfil não encontrado para esta sessão.");
  }

  return profile as ProfileRow;
}

/** E-mail da conta logada (auth), para vincular pedidos cadastrados com ele. */
export async function getAuthenticatedEmail(): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user?.email ?? null;
}

/**
 * Exige sessão E que a pessoa seja membro da loja aberta agora (dono,
 * gerente ou equipe) ou dono da plataforma. A loja vem do endereço da
 * requisição (ver lib/store/current.ts), nunca de um campo do navegador.
 * O RLS do banco é a segunda camada: repete essa mesma regra por loja.
 */
export async function requireStoreAdmin(): Promise<{ profile: ProfileRow; store: CurrentStore }> {
  const profile = await requireAuthenticatedProfile();
  const store = await getCurrentStore();
  const supabase = await createSupabaseServerClient();

  const [{ data: member }, { data: platformAdmin }] = await Promise.all([
    supabase.from("store_members").select("role").eq("store_id", store.id).eq("user_id", profile.id).maybeSingle(),
    supabase.from("platform_admins").select("user_id").eq("user_id", profile.id).maybeSingle(),
  ]);

  if (!member && !platformAdmin) {
    throw new ForbiddenError();
  }
  return { profile, store };
}

/** Compatível com o código existente: agora significa "administra ESTA loja". */
export async function requireAdminProfile(options?: { allowUnpaid?: boolean }): Promise<ProfileRow> {
  const { profile, store } = await requireStoreAdmin();

  // Loja de cliente só usa o painel depois de autorizar a mensalidade (o 1º mês é grátis).
  // A página de pagamentos é a única liberada antes disso.
  if (!options?.allowUnpaid && !store.is_platform_owned) {
    const service = createSupabaseServiceClient();
    const { data: billing } = await service
      .from("store_billing")
      .select("subscription_status, painel_liberado")
      .eq("store_id", store.id)
      .maybeSingle();
    const authorized = isStoreAuthorized(billing);
    // Cobrança (mensalidade ou avulsa) vencida há mais de 3 dias também bloqueia o painel (a tela de pagamentos segue liberada).
    const { data: invoices } = await service.from("billing_invoices").select("status, due_date").eq("store_id", store.id).in("kind", ["mensalidade", "cobranca"]);
    const overdue = isBlockedByOverdue(invoices ?? [], new Date().toISOString().slice(0, 10));
    if (!authorized || overdue) {
      const { storeBasePath } = await import("@/lib/store/base-path");
      redirect(`${await storeBasePath()}/admin/pagamentos`);
    }
  }
  return profile;
}

/**
 * Acesso ao dinheiro da loja (pagamentos, destaque, histórico de vendas, assinatura).
 * A agência gerencia a loja, mas não vê nem altera nada financeiro.
 */
export async function requireStoreFinanceAdmin(): Promise<{ profile: ProfileRow; store: CurrentStore }> {
  const { profile, store } = await requireStoreAdmin();
  const service = createSupabaseServiceClient();
  const [{ data: member }, { data: platformAdmin }] = await Promise.all([
    service.from("store_members").select("role").eq("store_id", store.id).eq("user_id", profile.id).maybeSingle(),
    service.from("platform_admins").select("user_id").eq("user_id", profile.id).maybeSingle(),
  ]);
  if (!platformAdmin && member?.role !== "dono") {
    throw new ForbiddenError();
  }
  return { profile, store };
}
