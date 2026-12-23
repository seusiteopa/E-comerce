import type { Metadata } from "next";
import { redirect } from "next/navigation";
import LoginView from "@/components/conta/LoginView";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Entrar",
  description: "Entre na sua conta Vecorion: lojas, sites, compras, downloads e assinaturas em um só lugar.",
};

/** Quem já está logado não vê a tela de login: vai para o destino pedido ou para a própria conta. */
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ redirecionar?: string }> }) {
  const { redirecionar } = await searchParams;
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    // Só aceita caminhos do próprio site (nada de //outro-site.com).
    const safe = redirecionar && redirecionar.startsWith("/") && !redirecionar.startsWith("//") ? redirecionar : "/conta";
    redirect(safe);
  }
  return <LoginView />;
}
