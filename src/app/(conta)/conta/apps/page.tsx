import type { Metadata } from "next";
import Link from "next/link";
import { Smartphone, Store } from "lucide-react";
import InstalarAppButton from "@/components/conta/InstalarAppButton";
import IconeAppEditor from "@/components/conta/IconeAppEditor";
import { requireAuthenticatedProfile } from "@/lib/auth";
import { formatarReais, primeiroMesCents } from "@/data/servicos";
import { getPrecosApp } from "@/lib/billing/precos-servicos";
import { APP_ESTADO_LABEL, APK_STATUS_LABEL, PLAY_STORE_STATUS_LABEL } from "@/lib/apps/aplicativos";
import { listMyApps } from "@/lib/apps/aplicativos-service";

export const metadata: Metadata = { title: "Aplicativos", robots: { index: false, follow: false } };

/**
 * Aba Aplicativos (Etapa 5): app do sistema Vecorion (área do cliente),
 * app da Loja Vecorion como modelo e os aplicativos das lojas/sites do
 * cliente (assinatura adicional por loja/site, APK e Play Store opcional).
 */
export default async function ContaAppsPage() {
  const profile = await requireAuthenticatedProfile();
  const [apps, precos] = await Promise.all([listMyApps(profile.id), getPrecosApp()]);

  return (
    <div className="flex flex-col gap-6">
      <div className="dark-tech animate-fade-slide overflow-hidden rounded-3xl p-6 text-white sm:p-8">
        <p className="flex items-center gap-2 font-mono-label text-xs uppercase text-ciano">
          <Smartphone size={15} aria-hidden="true" /> Aplicativo do sistema
        </p>
        <h2 className="mt-2 text-2xl font-semibold">Vecorion no seu celular</h2>
        <p className="mt-2 max-w-xl text-sm text-white/80">
          Instale o aplicativo Vecorion e abra sua conta em tela cheia: lojas, sites, criações, compras,
          assinaturas e dados. As lojas públicas e a compra dos visitantes continuam na web.
        </p>
        <div className="mt-5">
          <InstalarAppButton nome="Vecorion" />
        </div>
      </div>

      <div className="card-tech animate-fade-slide rounded-3xl border border-line bg-surface p-6 shadow-sm">
        <p className="flex items-center gap-2 font-mono-label text-xs uppercase text-ink-soft">
          <Store size={15} aria-hidden="true" /> Modelo
        </p>
        <h2 className="mt-2 text-xl font-semibold text-ink">App da Loja Vecorion</h2>
        <p className="mt-1 max-w-xl text-sm text-ink-soft">
          A nossa loja já é um aplicativo instalável — é o modelo do que a sua loja ou site pode virar.
          Abra a loja e toque em instalar para ver como fica no celular.
        </p>
        <Link
          href="/lojas/vecorion"
          className="mt-4 inline-block rounded-full bg-navy px-5 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:opacity-90"
        >
          Abrir a Loja Vecorion
        </Link>
      </div>

      <div>
        <h2 className="text-xl font-semibold text-ink">Aplicativos das minhas lojas e sites</h2>
        <p className="mt-1 text-sm text-ink-soft">
          {precos.mensalCents
            ? `Transformar uma loja ou site em aplicativo custa ${formatarReais(precos.mensalCents)}/mês por loja/site (1º mês ${formatarReais(primeiroMesCents(precos.mensalCents))} com 90% OFF), como assinatura adicional.`
            : "O valor mensal do aplicativo ainda está a definir — você já pode registrar o pedido no card da loja/site e nada é cobrado."}{" "}
          O botão fica no card de cada loja e de cada site.
        </p>

        {apps.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-line p-8 text-center">
            <p className="text-sm text-ink-soft">Você ainda não transformou nenhuma loja ou site em aplicativo.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              <Link href="/conta/lojas" className="rounded-full bg-navy px-5 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:opacity-90">
                Minhas lojas
              </Link>
              <Link href="/conta/sites" className="rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-paper">
                Meus sites
              </Link>
            </div>
          </div>
        ) : (
          <ul className="mt-4 grid gap-5 md:grid-cols-2">
            {apps.map(({ app, estado, assinatura }) => (
              <li key={app.id} className="card-tech animate-fade-slide flex flex-col gap-3 rounded-3xl border border-line bg-surface p-6 shadow-sm">
                <div className="flex items-center gap-4">
                  {app.icon_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={app.icon_url} alt="" className="h-14 w-14 rounded-2xl object-contain" />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-navy text-sm font-bold text-white">
                      {app.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <p className="font-semibold text-ink">{app.name}</p>
                    <p className="text-xs text-ink-soft">
                      {app.store_id ? "Aplicativo da loja" : "Aplicativo do site"} · {APP_ESTADO_LABEL[estado]}
                    </p>
                  </div>
                </div>
                {assinatura && (
                  <p className="text-xs text-ink-soft">
                    Assinatura do app: {formatarReais(assinatura.monthly_amount_cents)}/mês ·{" "}
                    <Link href="/conta/assinaturas" className="font-semibold text-navy underline">
                      Minhas assinaturas
                    </Link>
                  </p>
                )}
                <p className="text-xs text-ink-soft">
                  {APK_STATUS_LABEL[app.apk_status] ?? app.apk_status} ·{" "}
                  {PLAY_STORE_STATUS_LABEL[app.play_store_status] ?? app.play_store_status}
                </p>
                <IconeAppEditor appId={app.id} nome={app.name} iconUrl={app.icon_url} />
                <div className="flex flex-wrap gap-2">
                  <Link href={`/app/${app.slug}`} className="rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90">
                    Abrir / instalar
                  </Link>
                  {app.apk_status === "pronto" && app.apk_url && (
                    <a href={app.apk_url} download className="rounded-xl border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-paper">
                      Baixar APK
                    </a>
                  )}
                  {app.play_store_status === "publicado" && app.play_store_url && (
                    <a href={app.play_store_url} target="_blank" rel="noopener noreferrer" className="rounded-xl border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-paper">
                      Play Store
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
