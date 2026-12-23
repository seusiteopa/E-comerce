import { customStorePage } from "@/lib/store/store-pages";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import LegalDocument from "@/components/layout/LegalDocument";
import { politicaDePrivacidade, termosDeUso, trocasEDevolucao, type LegalDocument as LegalDocumentData } from "@/data/legal";

interface PolicyPageProps {
  params: Promise<{ slug: string }>;
}

/** Rotas antigas /politicas/* continuam vivas, com o mesmo conteúdo real das páginas novas. */
const policies: Record<string, { document: LegalDocumentData; canonical: string }> = {
  privacidade: { document: politicaDePrivacidade, canonical: "/privacidade" },
  termos: { document: termosDeUso, canonical: "/termos" },
  "trocas-e-devolucao": { document: trocasEDevolucao, canonical: "/politicas/trocas-e-devolucao" },
};

export async function generateMetadata({ params }: PolicyPageProps): Promise<Metadata> {
  const { slug } = await params;
  const policy = policies[slug];
  if (!policy) return { title: "Política não encontrada" };
  return {
    title: policy.document.title,
    description: policy.document.description,
    alternates: { canonical: policy.canonical },
  };
}

export default async function PolicyPage({ params }: PolicyPageProps) {
  const { slug } = await params;
  const custom = await customStorePage(slug as "privacidade" | "termos" | "trocas-e-devolucao");
  if (custom) return custom;
  const policy = policies[slug];
  if (!policy) notFound();
  return <LegalDocument document={policy.document} />;
}
