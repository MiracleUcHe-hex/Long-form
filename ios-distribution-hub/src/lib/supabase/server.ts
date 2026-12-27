import "server-only";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/lib/database.types";
import { env } from "@/lib/env";

// The browser never talks to Supabase with the session, so the cookies can be HttpOnly.
export function sessionCookieOptions(): CookieOptions {
  return { httpOnly: true, sameSite: "lax", secure: env().APP_URL.startsWith("https://"), path: "/" };
}

/** Acts as the signed-in user: every query is subject to Row Level Security. */
export async function userDb() {
  const store = await cookies();
  return createServerClient<Database>(env().SUPABASE_URL, env().SUPABASE_PUBLISHABLE_KEY, {
    cookieOptions: sessionCookieOptions(),
    cookies: {
      getAll: () => store.getAll(),
      setAll: (all) => {
        try {
          all.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Server Components cannot set cookies; proxy.ts refreshes the session instead.
        }
      },
    },
  });
}
