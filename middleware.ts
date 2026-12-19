import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

const SESSION_COOKIE = "cf_session";
const PUBLIC_PATHS = ["/login", "/signup", "/forgot-password"];

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const USE_LOCAL = process.env.CONTENT_FORGE_USE_LOCAL_STORE === "true";
const SUPABASE_ON = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY) && !USE_LOCAL;

function isPublic(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

function gate(pathname: string, hasSession: boolean, request: NextRequest, response: NextResponse) {
  if (hasSession && isPublic(pathname)) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }
  if (!hasSession && !isPublic(pathname)) {
    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/") loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }
  return response;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // ── Local/dev mode: simple cookie gate ──
  if (!SUPABASE_ON) {
    const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
    return gate(pathname, hasSession, request, NextResponse.next());
  }

  // ── Supabase mode: refresh the SSR session and sync cookies ──
  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return gate(pathname, Boolean(user), request, response);
}

export const config = {
  // Exclude /api (routes handle their own auth — e.g. the cron-driven trends refresh) and static assets.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
