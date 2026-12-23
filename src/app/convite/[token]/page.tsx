import type { Metadata } from "next";
import Container from "@/components/ui/Container";
import AceitarConviteForm from "@/components/AceitarConviteForm";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { conviteExpirado, hashTokenConvite } from "@/lib/partners/convite";

export const metadata: Metadata = { title: "Convite Vecorion", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Aceite do convite: agência/admin cadastrou o site/loja do cliente e
 * mandou o convite; aqui o cliente cria a própria senha e entra com os
 * pedidos dele já vinculados. Depois, em Conta → Agência, ele decide se
 * permite a agência gerenciar os negócios dele dentro da Vecorion.
 */
export default async function ConvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const service = createSupabaseServiceClient();
  const { data: convite } = await service
    .from("client_invites")
    .select("email, name, expires_at, used_at")
    .eq("token_hash", hashTokenConvite(token))
    .maybeSingle()
    .then(
      (r) => r,
      () => ({ data: null }),
    );
  const valido = convite && !convite.used_at && !conviteExpirado(convite.expires_at);

  return (
    <main id="conteudo-principal" className="py-16">
      <Container>
        <div className="dark-tech animate-fade-slide mx-auto max-w-xl rounded-3xl p-8 text-white">
          <p className="font-mono-label text-xs uppercase text-ciano">Convite Vecorion</p>
          <h1 className="mt-2 text-2xl font-semibold">Seu acesso está pronto</h1>
          <p className="mt-2 text-sm leading-relaxed text-white/80">
            Seu site/loja já foi cadastrado no sistema da Vecorion. Crie a sua própria senha para
            entrar e ver tudo na sua conta. Ninguém da Vecorion sabe a sua senha.
          </p>
        </div>
        <div className="mx-auto mt-6 max-w-xl rounded-2xl border border-border bg-surface p-6">
          {valido ? (
            <>
              <p className="mb-4 text-sm text-ink-soft">
                Convite para <strong className="text-ink">{convite.email}</strong>
              </p>
              <AceitarConviteForm token={token} nomeInicial={convite.name ?? ""} />
            </>
          ) : (
            <p className="text-sm leading-relaxed text-ink">
              Este convite não vale mais (expirou ou já foi usado). Peça um novo convite para quem
              cadastrou seu site/loja, ou entre com seu e-mail e senha se você já criou a conta.
            </p>
          )}
        </div>
      </Container>
    </main>
  );
}
