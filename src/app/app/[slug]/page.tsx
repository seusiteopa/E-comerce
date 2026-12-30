import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Container from "@/components/ui/Container";
import InstalarAppButton from "@/components/conta/InstalarAppButton";
import { APP_ESTADO_LABEL, appLiberado } from "@/lib/apps/aplicativos";
import { appPorSlug } from "@/lib/apps/aplicativos-service";

/**
 * Tela de abertura do aplicativo de um cliente (loja/site transformado).
 * O app instalado abre aqui, confere a assinatura (mesma régua de
 * atraso/suspensão da Etapa 4) e abre a loja/site em tela cheia.
 * Sem transferência: o aplicativo vive dentro do sistema Vecorion.
 */
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const com = await appPorSlug(slug);
  return {
    title: com ? `${com.app.name} — aplicativo` : "Aplicativo",
    robots: { index: false, follow: false },
    manifest: `/pwa/app/${slug}/manifest.webmanifest`,
    appleWebApp: { capable: true, title: com?.app.name ?? "Aplicativo", statusBarStyle: "black-translucent" },
  };
}

export default async function AppClientePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9-]+$/.test(slug)) notFound();
  const com = await appPorSlug(slug);
  if (!com) notFound();
  const { app, estado } = com;
  const liberado = appLiberado(estado);

  return (
    <section className="py-10 sm:py-14">
      <Container>
        <div className="dark-tech animate-fade-slide mx-auto flex max-w-xl flex-col items-center gap-5 overflow-hidden rounded-3xl p-8 text-center text-white sm:p-10">
          {app.icon_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={app.icon_url} alt="" className="h-24 w-24 rounded-3xl bg-white/10 object-contain p-2 shadow-lg" />
          ) : (
            <div className="flex h-24 w-24 items-center justify-center rounded-3xl bg-white/10 text-2xl font-bold text-ciano shadow-lg">
              {app.name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <p className="font-mono-label text-xs uppercase text-ciano">Aplicativo</p>
            <h1 className="mt-1 text-3xl font-semibold">{app.name}</h1>
            <p className="mt-2 text-sm text-white/80">{APP_ESTADO_LABEL[estado]}</p>
          </div>

          {liberado ? (
            <>
              {estado === "atrasado" && (
                <p role="alert" className="rounded-2xl bg-status-warning-bg px-4 py-3 text-sm font-semibold text-status-warning">
                  A mensalidade do aplicativo está atrasada. Pague em Minhas assinaturas para não suspender.
                </p>
              )}
              <InstalarAppButton nome={app.name} />
              <a
                href={app.target_path}
                className="rounded-full border border-white/30 px-8 py-3 text-base font-semibold text-white transition hover:bg-white/10"
              >
                Abrir {app.name} sem instalar
              </a>
              {app.apk_status === "pronto" && app.apk_url && (
                <p className="text-xs text-white/60">
                  Prefere o arquivo?{" "}
                  <a href={app.apk_url} download className="font-semibold text-ciano underline">
                    Baixar APK (opcional)
                  </a>{" "}
                  — o Android pode mostrar aviso de segurança nesse caminho. O botão grande acima instala
                  direto, sem esse aviso.
                </p>
              )}
              {app.play_store_status === "publicado" && app.play_store_url && (
                <a href={app.play_store_url} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-ciano underline">
                  Ver na Play Store
                </a>
              )}
            </>
          ) : estado === "aguardando_pagamento" ? (
            <>
              <p className="text-sm text-white/80">
                Falta pagar o primeiro mês com 90% OFF para ativar o aplicativo. O pagamento fica na conta do dono,
                em Minhas assinaturas.
              </p>
              <Link href="/conta/assinaturas" className="rounded-full bg-ciano px-8 py-3.5 text-base font-bold text-navy-deep transition hover:-translate-y-0.5 hover:opacity-90">
                Pagar e ativar
              </Link>
            </>
          ) : estado === "suspenso" ? (
            <>
              <p role="alert" className="text-sm text-white/80">
                Aplicativo suspenso por atraso da mensalidade. A loja/site continua no ar na web; pagando a
                mensalidade do app, ele reativa na hora.
              </p>
              <Link href="/conta/assinaturas" className="rounded-full bg-ciano px-8 py-3.5 text-base font-bold text-navy-deep transition hover:-translate-y-0.5 hover:opacity-90">
                Pagar e reativar
              </Link>
              <a href={app.target_path} className="text-sm font-semibold text-ciano underline">
                Abrir na web enquanto isso
              </a>
            </>
          ) : estado === "aguardando_valor" ? (
            <p className="text-sm text-white/80">
              O valor mensal do aplicativo ainda está a definir com a Vecorion — nada é cobrado por enquanto.
              Assim que for definido, o dono ativa com 90% OFF no primeiro mês.
            </p>
          ) : (
            <p className="text-sm text-white/80">Este aplicativo foi cancelado. A loja/site segue disponível na web.</p>
          )}

          <p className="text-xs text-white/50">Aplicativo dentro do sistema Vecorion, sem transferência para fora.</p>
        </div>
      </Container>
    </section>
  );
}
