import type { Metadata } from "next";
import { requireAuthenticatedProfile } from "@/lib/auth";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import AgenciaAutorizacao from "@/components/conta/AgenciaAutorizacao";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Minha agência", robots: { index: false, follow: false } };

/**
 * Agência da carteira do cliente (Etapa 6): a Vecorion distribui o cliente
 * para uma agência e ele autoriza (ou revoga) o acesso aqui. A conta, as
 * lojas e os serviços continuam sendo do cliente.
 */
export default async function ContaAgenciaPage() {
  const profile = await requireAuthenticatedProfile();
  const service = createSupabaseServiceClient();
  const { data: vinculo } = await service
    .from("partner_clients")
    .select("status, assigned_at, authorized_at, partners(name, status)")
    .eq("client_user_id", profile.id)
    .maybeSingle();
  const agencia = vinculo
    ? ((Array.isArray(vinculo.partners) ? vinculo.partners[0] : vinculo.partners) as
        | { name: string; status: string }
        | null)
    : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="dark-tech animate-fade-slide rounded-3xl p-6 text-white sm:p-8">
        <p className="font-mono-label text-xs uppercase text-ciano">Agência parceira</p>
        <h2 className="mt-2 text-2xl font-semibold">Quem ajuda no seu negócio</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/80">
          Algumas contas são atendidas por uma agência parceira da Vecorion. A conta é sua, as
          lojas e os serviços são seus — a agência só acessa para ajudar (produtos, configuração,
          banners, imagens, vídeos, redes sociais e anúncios) depois da sua autorização registrada
          aqui, e você pode revogar quando quiser.
        </p>
      </div>

      {!vinculo || !agencia ? (
        <div className="card-tech animate-fade-slide rounded-2xl border border-line bg-surface p-6">
          <h3 className="text-base font-semibold text-ink">Nenhuma agência vinculada</h3>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            Sua conta é atendida direto pela Vecorion. Se uma agência parceira passar a cuidar da
            sua conta, ela aparece aqui para você autorizar o acesso — nada é liberado sem o seu
            &ldquo;autorizo&rdquo;.
          </p>
        </div>
      ) : (
        <div className="card-tech animate-fade-slide rounded-2xl border border-line bg-surface p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-ink">{agencia.name}</h3>
              <p className="mt-1 text-sm text-ink-soft">
                {vinculo.status === "autorizado"
                  ? `Acesso autorizado${vinculo.authorized_at ? ` em ${formatDate(vinculo.authorized_at)}` : ""}. A agência pode ajudar nas suas lojas e serviços.`
                  : vinculo.status === "revogado"
                    ? "Você revogou o acesso. A agência não vê suas lojas nem seus serviços."
                    : "A Vecorion indicou esta agência para a sua conta. Ela ainda não acessa nada — só depois que você autorizar."}
              </p>
              <p className="mt-1 text-xs text-ink-soft">
                Vinculada em {formatDate(vinculo.assigned_at)}
                {agencia.status !== "ativo" ? " · agência suspensa no momento (sem acesso)" : ""}
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                vinculo.status === "autorizado"
                  ? "bg-emerald-100 text-emerald-800"
                  : vinculo.status === "revogado"
                    ? "bg-red-100 text-red-800"
                    : "bg-amber-100 text-amber-800"
              }`}
            >
              {vinculo.status === "autorizado"
                ? "Autorizada"
                : vinculo.status === "revogado"
                  ? "Revogada"
                  : "Aguardando sua autorização"}
            </span>
          </div>
          <div className="mt-5">
            <AgenciaAutorizacao autorizado={vinculo.status === "autorizado"} />
          </div>
        </div>
      )}
    </div>
  );
}
