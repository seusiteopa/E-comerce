import { normalizarEmail } from "@/lib/partners/convite";

/**
 * Pedidos cadastrados pelo admin/agência nascem sem conta
 * (service_briefs.user_id nulo) e só eram vinculados quando o cliente
 * aceitava o convite. Se o cliente já tinha conta com o mesmo e-mail, o
 * site nunca aparecia em Minha conta → Sites. Ao abrir a conta, vinculamos
 * os pedidos sem dono cujo e-mail é o da conta logada (mesma regra do
 * convite), sem duplicar nada.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ServiceClient = any;

export async function vincularBriefsSemContaPorEmail(
  service: ServiceClient,
  userId: string,
  email: string | null | undefined,
): Promise<number> {
  const normalizado = normalizarEmail(email ?? "");
  if (!normalizado) return 0;
  // ilike trata % e _ como curingas: escapar para casar o e-mail exato.
  const padrao = normalizado.replace(/[%_\\]/g, (c) => `\\${c}`);
  const { data, error } = await service
    .from("service_briefs")
    .update({ user_id: userId })
    .is("user_id", null)
    .ilike("email", padrao)
    .select("id");
  if (error) return 0;
  return data?.length ?? 0;
}

/** Junta duas listas de pedidos sem repetir o mesmo id (ordem da 1ª manda). */
export function mesclarBriefsSemDuplicar<T extends { id: string }>(principais: T[], extras: T[]): T[] {
  const vistos = new Set(principais.map((b) => b.id));
  return [...principais, ...extras.filter((b) => !vistos.has(b.id))];
}

export async function ehAdminPlataforma(service: ServiceClient, userId: string): Promise<boolean> {
  const { data } = await service.from("platform_admins").select("user_id").eq("user_id", userId).maybeSingle();
  return Boolean(data);
}
