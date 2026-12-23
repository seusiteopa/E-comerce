import type { Metadata } from "next";
import LegalDocument from "@/components/layout/LegalDocument";
import { customStorePage } from "@/lib/store/store-pages";
import { politicaDePrivacidade } from "@/data/legal";

export const metadata: Metadata = {
  title: politicaDePrivacidade.title,
  description: politicaDePrivacidade.description,
  alternates: { canonical: "/privacidade" },
};

export default async function PrivacidadePage() {
  const custom = await customStorePage("privacidade");
  if (custom) return custom;
  return <LegalDocument document={politicaDePrivacidade} />;
}
