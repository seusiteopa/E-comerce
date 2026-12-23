import { customStorePage } from "@/lib/store/store-pages";
import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/ui/Container";
import SectionEyebrow from "@/components/ui/SectionEyebrow";
import WhatsAppButton from "@/components/ui/WhatsAppButton";
import { contact } from "@/data/site";
import { getSiteSettings } from "@/lib/data/site-settings";

export const metadata: Metadata = {
  title: "Contato",
  description: "Fale com a Vecorion pelo WhatsApp ou e-mail de suporte: dúvidas, pedidos, trocas e devoluções.",
  alternates: { canonical: "/contato" },
};

export default async function ContatoPage() {
  const custom = await customStorePage("contato");
  if (custom) return custom;
  const settings = await getSiteSettings();
  const whatsappNumber = settings.whatsapp_number?.trim();
  const email = settings.contact_email?.trim() || (settings._platform === "1" ? contact.email : "");

  return (
    <section className="py-16 sm:py-20">
      <Container className="grid min-w-0 gap-12 lg:grid-cols-[1fr_1fr]">
        <div>
          <SectionEyebrow>Contato</SectionEyebrow>
          <h1 className="mt-3 text-4xl font-semibold text-ink sm:text-5xl">Fale com a gente</h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-ink-soft">
            Atendimento 100% online para todo o Brasil, pelo WhatsApp e pelo e-mail de suporte.
          </p>

          <div className="mt-8 flex flex-col items-start gap-4">
            <WhatsAppButton phone={whatsappNumber} />
            {email && (
              <p className="text-sm text-ink-soft">
                E-mail de suporte:{" "}
                <a href={`mailto:${email}`} className="font-semibold text-navy hover:underline">
                  {email}
                </a>
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <div className="animate-fade-slide rounded-2xl border border-line bg-surface p-7">
            <h2 className="text-lg font-semibold text-ink">Pedido, troca ou devolução</h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-soft">
              Informe o número do pedido e o e-mail usado na compra. Arrependimento em até 7 dias após o recebimento,
              defeito ou produto diferente são resolvidos sem custo para você — veja{" "}
              <Link href="/politicas/trocas-e-devolucao" className="font-semibold text-navy hover:underline">
                Trocas e Devolução
              </Link>
              .
            </p>
          </div>
          <div className="animate-fade-slide rounded-2xl border border-line bg-surface p-7">
            <h2 className="text-lg font-semibold text-ink">Serviços e assinaturas</h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-soft">
              Dúvidas sobre loja virtual, site, redes sociais, anúncios ou outro serviço? Veja preços e como funciona
              em{" "}
              <Link href="/servicos" className="font-semibold text-navy hover:underline">
                Serviços
              </Link>{" "}
              ou chame no WhatsApp.
            </p>
            <div className="mt-5">
              <WhatsAppButton phone={whatsappNumber} />
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
