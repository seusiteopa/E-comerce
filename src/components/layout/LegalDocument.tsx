import Container from "@/components/ui/Container";
import type { LegalDocument as LegalDocumentData } from "@/data/legal";

/** Página legal/institucional: faixa dark tech + texto legível. */
export default function LegalDocument({ document }: { document: LegalDocumentData }) {
  return (
    <>
      <section className="dark-tech">
        <Container className="max-w-3xl py-14 sm:py-16">
          <p className="font-mono-label text-xs uppercase text-ciano">Vecorion</p>
          <h1 className="mt-3 text-3xl font-semibold sm:text-4xl">{document.title}</h1>
          <p className="mt-3 text-sm text-white/70">Atualizado em {document.updatedAt}.</p>
        </Container>
      </section>
      <section className="py-12 sm:py-16">
        <Container className="max-w-3xl">
          <div className="flex flex-col gap-10">
            {document.sections.map((section) => (
              <div key={section.heading} className="animate-fade-slide">
                <h2 className="text-lg font-semibold text-ink">{section.heading}</h2>
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph.slice(0, 40)} className="mt-3 text-sm leading-relaxed text-ink-soft">
                    {paragraph}
                  </p>
                ))}
              </div>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}
