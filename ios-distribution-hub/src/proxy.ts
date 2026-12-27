import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";

const PROTECTED = /^\/(dashboard|onboarding|account|notifications|org|admin|invitations)(\/|$)/;
const GUEST_ONLY = /^\/(login|register)$/;

/** Refreshes the session cookie and gives a fast redirect. Real authorization happens in pages and API routes. */
export async function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const csp = contentSecurityPolicy(nonce);
  request.headers.set("x-nonce", nonce);
  request.headers.set("content-security-policy", csp); // Next.js reads the nonce from here
  let response = NextResponse.next({ request });
  const supabase = createServerClient(env().SUPABASE_URL, env().SUPABASE_PUBLISHABLE_KEY, {
    cookieOptions: { httpOnly: true, sameSite: "lax", secure: env().APP_URL.startsWith("https://"), path: "/" },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (all) => {
        all.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        all.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  const { pathname, search } = request.nextUrl;

  if (!data.user && PROTECTED.test(pathname)) {
    return redirectKeepingCookies(request, response, `/login?next=${encodeURIComponent(pathname + search)}`);
  }
  if (data.user && GUEST_ONLY.test(pathname)) return redirectKeepingCookies(request, response, "/dashboard");
  response.headers.set("content-security-policy", csp);
  return response;
}

function contentSecurityPolicy(nonce: string) {
  const storage = new URL(env().SUPABASE_URL).origin; // direct uploads and signed icon URLs
  const dev = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: ${storage}`,
    "font-src 'self'",
    `connect-src 'self' ${storage}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

function redirectKeepingCookies(request: NextRequest, from: NextResponse, to: string) {
  const redirect = NextResponse.redirect(new URL(to, request.url));
  from.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

export const config = {
  matcher: ["/((?!_next/|api/webhooks|api/health|favicon.ico|.*\\.(?:svg|png|ico|txt|webmanifest)$).*)"],
};
