import type { Metadata } from "next";
import LegalDocument from "@/components/layout/LegalDocument";
import { customStorePage } from "@/lib/store/store-pages";
import { termosDeUso } from "@/data/legal";

export const metadata: Metadata = {
  title: termosDeUso.title,
  description: termosDeUso.description,
  alternates: { canonical: "/termos" },
};

export default async function TermosPage() {
  const custom = await customStorePage("termos");
  if (custom) return custom;
  return <LegalDocument document={termosDeUso} />;
}
