import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { DEFAULT_STORE_SLUG, cleanHost, isPlatformRootHost, parseStoreHost } from "@/lib/store/host";

/**
 * Camada 1 de autorização (a camada 2 é o RLS no banco — Etapa 2/9).
 * - Rotas /lojas/<loja>/... são reescritas para a rota da loja, informando a loja por cabeçalho.
 * - Qualquer cabeçalho x-store-slug enviado pelo cliente é removido: só o proxy define a loja.
 * - Renova o cookie de sessão do Supabase nas áreas protegidas.
 * - Bloqueia /conta/* sem sessão (redireciona para /login).
 * - /admin/*: exige login aqui; a permissão de administrador é conferida em cada página e ação.
 */

const STORE_HEADER = "x-store-slug";
const PROTECTED_PREFIXES = ["/conta", "/admin", "/plataforma"];

function sanitizedHeaders(request: NextRequest, slug?: string): Headers {
  const headers = new Headers(request.headers);
  headers.delete(STORE_HEADER);
  if (slug) headers.set(STORE_HEADER, slug);
  return headers;
}

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
}


/** Renova a sessão do Supabase (token vence em ~1h) e grava os cookies novos na resposta. */
async function refreshSessionOnResponse(request: NextRequest, response: NextResponse) {
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

/** Só renova quando há sessão no navegador (evita uma chamada ao banco em visitas anônimas). */
function hasSupabaseSession(request: NextRequest): boolean {
  return request.cookies.getAll().some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "";
  const isPlatformAddress = isPlatformRootHost(host) || cleanHost(host) === "localhost";

  // URL canônica única (Etapa 1 — 23/12/2026): no endereço da plataforma, o
  // produto mora em /lojas/<loja-padrão>/produtos/<slug> (endereço já
  // divulgado nos anúncios). A rota duplicada da raiz redireciona de forma
  // permanente, sem quebrar link nem imagem OG. Em domínio próprio/subdomínio
  // de loja, a raiz continua sendo o endereço canônico daquela loja.
  if (isPlatformAddress && /^\/(produtos|categorias)(\/.*)?$/.test(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = `/lojas/${DEFAULT_STORE_SLUG}${pathname}`;
    return NextResponse.redirect(url, 308);
  }
  // Páginas legais novas são canônicas na raiz; as antigas /politicas/* redirecionam.
  if (isPlatformAddress && (pathname === "/politicas/termos" || pathname === "/politicas/privacidade")) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.replace("/politicas", "");
    return NextResponse.redirect(url, 308);
  }

  // /lojas/<loja>/...: reescreve para a rota da loja (áreas protegidas seguem o endereço direto).
  const lojaMatch = pathname.match(/^\/lojas\/([a-z0-9-]+)(\/.*)?$/);
  if (lojaMatch) {
    const slug = lojaMatch[1];
    const rest = lojaMatch[2] ?? "/";
    if (rest === "/conta" || rest.startsWith("/conta/") || rest === "/plataforma" || rest.startsWith("/plataforma/")) {
      return NextResponse.redirect(new URL(rest, request.url), 308);
    }
    if (slug === DEFAULT_STORE_SLUG && (rest === "/politicas/termos" || rest === "/politicas/privacidade")) {
      const url = request.nextUrl.clone();
      url.pathname = rest.replace("/politicas", "");
      return NextResponse.redirect(url, 308);
    }
    // /admin dentro da loja: a permissão é conferida no layout do admin (login/home se não puder).
    const url = request.nextUrl.clone();
    url.pathname = rest;
    const rewritten = NextResponse.rewrite(url, { request: { headers: sanitizedHeaders(request, slug) } });
    if (hasSupabaseSession(request)) await refreshSessionOnResponse(request, rewritten);
    return rewritten;
  }

  // Home no endereço da plataforma: vitrine de serviços (Etapa 2), sem sair do endereço raiz.
  if (pathname === "/") {
    if (isPlatformRootHost(host)) {
      return NextResponse.rewrite(new URL("/inicio-plataforma", request.url), { request: { headers: sanitizedHeaders(request) } });
    }
    return NextResponse.next({ request: { headers: sanitizedHeaders(request) } });
  }

  // Demais páginas públicas: só higieniza o cabeçalho de loja, sem custo de banco.
  if (!isProtectedPath(pathname)) {
    const publicResponse = NextResponse.next({ request: { headers: sanitizedHeaders(request) } });
    if (hasSupabaseSession(request)) await refreshSessionOnResponse(request, publicResponse);
    return publicResponse;
  }

  const response = NextResponse.next({ request: { headers: sanitizedHeaders(request) } });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );

  const { data: { user } } = await supabase.auth.getUser();

  const isAccountRoute = pathname.startsWith("/conta");
  const isAdminRoute = pathname.startsWith("/admin");
  const isPlatformRoute = pathname.startsWith("/plataforma");

  // /plataforma: exige sessão aqui; a checagem de "dono da plataforma" é feita na própria página.
  if (isPlatformRoute && !user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirecionar", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if ((isAccountRoute || isAdminRoute) && !user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirecionar", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Rotas /admin: a permissão é conferida em cada página e ação (requireAdminProfile / requireStoreAdmin).
  // Aqui só exigimos login; repetir a consulta de permissão no proxy deixava cada clique lento.
  if (isAccountRoute && user) {
    // Quem administra: membro da loja deste endereço, ou dono da plataforma.
    const { slug, domain } = parseStoreHost(request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "");
    let storeId: string | null = null;
    if (slug) {
      storeId = (await supabase.from("stores").select("id").eq("slug", slug).maybeSingle()).data?.id ?? null;
    }
    if (!storeId && domain) {
      storeId = (await supabase.from("stores").select("id").eq("custom_domain", domain).maybeSingle()).data?.id ?? null;
    }
    if (!storeId) {
      storeId = (await supabase.from("stores").select("id").eq("slug", DEFAULT_STORE_SLUG).maybeSingle()).data?.id ?? null;
    }

    const [{ data: member }, { data: platformAdmin }] = await Promise.all([
      storeId
        ? supabase.from("store_members").select("role").eq("store_id", storeId).eq("user_id", user.id).maybeSingle()
        : Promise.resolve({ data: null }),
      supabase.from("platform_admins").select("user_id").eq("user_id", user.id).maybeSingle(),
    ]);
    const isAdmin = Boolean(member || platformAdmin);

    // Administrador que abre "minha conta" vai direto para o painel.
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|css|js|txt|xml)$).*)"],
};
