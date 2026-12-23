import { customStorePage } from "@/lib/store/store-pages";
import { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/ui/Container";
import SectionEyebrow from "@/components/ui/SectionEyebrow";
import { getCurrentStore } from "@/lib/store/current";

export const metadata: Metadata = {
  title: "Sobre a Vecorion",
  description: "A Vecorion vende e-books e eletrônicos na própria loja e constrói lojas, sites, cursos e conteúdo para clientes, em um só sistema.",
  alternates: { canonical: "/sobre" },
};

const values = ["Inovação", "Simplicidade", "Ética e transparência", "Foco no cliente", "Qualidade", "Aprendizado contínuo", "Acessibilidade"];

export default async function SobrePage() {
  const custom = await customStorePage("sobre");
  if (custom) return custom;
  const store = await getCurrentStore();
  const lojaHref = store.is_platform_owned ? `/lojas/${store.slug}` : "/produtos";

  return (
    <>
      <section className="dark-tech">
        <Container className="max-w-3xl py-14 sm:py-16">
          <p className="font-mono-label text-xs uppercase text-ciano">Sobre</p>
          <h1 className="mt-3 text-4xl font-semibold sm:text-5xl">A Vecorion</h1>
          <p className="mt-4 text-base leading-relaxed text-white/75">
            Tecnologia, inteligência artificial e inovação para pessoas, profissionais e pequenos negócios venderem e
            aparecerem online — com loja própria e serviços construídos pela Vecorion, em um só sistema.
          </p>
        </Container>
      </section>

      <section className="py-12 sm:py-16">
        <Container className="max-w-3xl">
          <div className="grid min-w-0 gap-5 sm:grid-cols-2">
            <div className="animate-fade-slide rounded-2xl border border-line bg-surface p-7">
              <h2 className="text-xl font-semibold text-ink">Loja Vecorion</h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                E-books com entrega digital imediata após o pagamento e eletrônicos internacionais com frete grátis
                embutido e prazo de 4 a 7 semanas. Você compra sem criar conta, pagando no Pix.
              </p>
              <Link href={lojaHref} className="mt-4 inline-block text-sm font-semibold text-navy hover:underline">
                Ver a loja →
              </Link>
            </div>
            <div className="animate-fade-slide rounded-2xl border border-line bg-surface p-7">
              <h2 className="text-xl font-semibold text-ink">Serviços para o seu negócio</h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                Loja virtual, site personalizado, curso, imagens, vídeos, redes sociais, gestão de anúncios e robô
                Instagram + WhatsApp. Você envia o briefing, paga o primeiro mês com 90% OFF e acompanha a produção
                até a entrega, dentro da sua conta.
              </p>
              <Link href="/servicos" className="mt-4 inline-block text-sm font-semibold text-navy hover:underline">
                Ver serviços e preços →
              </Link>
            </div>
          </div>

          <div className="mt-10 rounded-2xl border border-line bg-surface p-7">
            <h2 className="text-xl font-semibold text-ink">Missão</h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-soft">
              Apoiar pessoas e pequenos negócios com tecnologia simples, acessível e humana, ajudando cada ideia a
              ganhar vida no mundo digital.
            </p>
          </div>

          <div className="mt-10">
            <SectionEyebrow>Valores</SectionEyebrow>
            <ul className="mt-5 grid min-w-0 gap-3 sm:grid-cols-2">
              {values.map((v) => (
                <li key={v} className="flex items-center gap-3 text-sm text-ink-soft">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-navy" aria-hidden="true" />
                  {v}
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>
    </>
  );
}
