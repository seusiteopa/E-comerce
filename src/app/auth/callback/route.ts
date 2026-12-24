import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { ensureStoreCustomer, grantPlatformAccess } from "@/lib/store/customer";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

/** Retorno do login com Google: troca o código pela sessão e volta para onde a pessoa estava. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const next = request.nextUrl.searchParams.get("next") ?? "/conta/pedidos";
  // Só aceita caminhos internos (evita redirecionar para outro site).
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/conta/pedidos";

  if (code) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // Confirmação de cadastro: o contexto guardado no cadastro decide o
      // vínculo — comprador só daquela loja, ou conta do sistema.
      const user = data.user;
      const contexto = user?.user_metadata?.contexto;
      if (user && contexto === "sistema") {
        await grantPlatformAccess(user.id);
      } else if (user && contexto === "loja") {
        const slug = safeNext.match(/^\/lojas\/([a-z0-9-]+)/)?.[1];
        if (slug) {
          const service = createSupabaseServiceClient();
          const { data: store } = await service.from("stores").select("id").eq("slug", slug).maybeSingle();
          if (store) {
            await ensureStoreCustomer({
              storeId: store.id,
              profileId: user.id,
              fullName: typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : null,
            });
          }
        }
      }
      return NextResponse.redirect(new URL(safeNext, request.url));
    }
  }
  return NextResponse.redirect(new URL("/login?erro=google", request.url));
}
