import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Container from "@/components/ui/Container";
import ProjectBriefForm from "@/components/conta/ProjectBriefForm";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PROJECT_KINDS, PROJECT_LABEL, type ProjectKind } from "@/lib/projetos/formularios";
import { formatarReais, primeiroMesCents } from "@/data/servicos";
import { mensalCentsDe } from "@/lib/billing/contratacao";
import { getPrecosConfigurados } from "@/lib/billing/precos-servicos";

export const metadata: Metadata = { title: "Briefing — Vecorion" };

const TEXTO: Record<ProjectKind, string> = {
  loja: "Conte sobre a sua loja e o que você vende.",
  site: "Conte sobre a sua empresa e o que o site precisa ter.",
  imagens: "Conte o que as imagens precisam comunicar e onde serão usadas.",
  videos: "Conte o que o vídeo precisa mostrar e onde será publicado.",
  "redes-sociais": "Conte sobre a empresa, os perfis e os temas do primeiro mês. Nunca pedimos sua senha: a publicação usa acesso autorizado por você.",
  "gestao-anuncios": "Conte o que quer anunciar, a região e quanto pretende investir por mês. A mídia é paga por você na sua conta; a gestão é 20% do investimento.",
  robo: "Conte os perfis, o número e as mensagens do robô. A conexão é com autorização do dono, sem senha.",
  curso: "Conte o tema, os módulos e as aulas do seu curso e como quer vender.",
};

const VOLTA: Record<ProjectKind, string> = {
  loja: "/servicos/loja-virtual",
  site: "/servicos/site",
  imagens: "/servicos/imagens-videos",
  videos: "/servicos/imagens-videos",
  "redes-sociais": "/servicos/redes-sociais",
  "gestao-anuncios": "/servicos/gestao-anuncios",
  robo: "/servicos/robo",
  curso: "/servicos/curso",
};

export default async function BriefingPage({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (!PROJECT_KINDS.includes(kind as ProjectKind)) notFound();
  const k = kind as ProjectKind;
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const mensal =
    k === "robo" || k === "curso"
      ? mensalCentsDe(k, { configuradoCents: (await getPrecosConfigurados())[k] })
      : mensalCentsDe(k);

  return (
    <section className="py-12 sm:py-16">
      <Container className="max-w-2xl">
        <Link href={VOLTA[k]} className="text-sm font-semibold text-navy hover:underline">← Voltar</Link>
        <h1 className="mt-4 text-3xl font-semibold text-ink">Briefing: {PROJECT_LABEL[k]}</h1>
        <p className="mt-2 text-sm text-ink-soft">{TEXTO[k]} O briefing fica salvo na sua conta e você pode atualizá-lo quando quiser.</p>
        <p className="mt-4 rounded-2xl border border-ciano/40 bg-navy-deep p-4 text-sm text-white">
          {mensal !== null ? (
            <>
              <strong className="text-ciano">1º mês {formatarReais(primeiroMesCents(mensal))} (90% OFF)</strong>
              {" "}· depois {formatarReais(mensal)}/mês no Pix Automático. Você paga só depois de enviar o briefing.
            </>
          ) : k === "gestao-anuncios" ? (
            <>
              <strong className="text-ciano">Gestão = 20% do investimento mensal</strong>, com 90% OFF na taxa do
              1º mês. O investimento em mídia é separado e pago por você na sua conta de anúncio. Você paga a
              taxa só depois de enviar o briefing.
            </>
          ) : k === "robo" || k === "curso" ? (
            <>
              <strong className="text-ciano">Valor a definir</strong> — envie o briefing sem compromisso: nada é
              cobrado enquanto a Vecorion não definir o valor. Definido, vale o 90% OFF no primeiro mês.
            </>
          ) : (
            <>Pacote fechado conforme o briefing, sem mensalidade. O valor aparece no seu card para aprovar e pagar no Pix antes da produção.</>
          )}
        </p>
        <div className="mt-8">
          <ProjectBriefForm kind={k} mode="create" isAuthenticated={Boolean(user)} />
        </div>
      </Container>
    </section>
  );
}
